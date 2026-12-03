import { jidNormalizedUser, proto } from 'baileys';
import { createDecipheriv, hkdfSync } from 'crypto';

function messageBytes(value: unknown): Buffer | undefined {
  if (typeof value === 'string') return Buffer.from(value, 'base64');
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (Array.isArray(value) && value.every((byte) => Number.isInteger(byte) && byte >= 0 && byte <= 255)) {
    return Buffer.from(value);
  }
  if (value && typeof value === 'object' && 'type' in value && value.type === 'Buffer' && 'data' in value) {
    return messageBytes(value.data);
  }
  return undefined;
}

function sender(key: proto.IMessageKey, ownJid: string, ownLid?: string): string {
  const chat = key.remoteJid || '';
  const jid = key.fromMe ? (chat.endsWith('@lid') ? ownLid : ownJid) : key.participant || chat;
  if (!jid || jid.endsWith('@g.us')) throw new Error('Missing edit sender JID');
  return jidNormalizedUser(jid);
}

export function decryptMessageEdit(
  envelope: proto.Message.ISecretEncryptedMessage,
  original: proto.IWebMessageInfo,
  editKey: proto.IMessageKey,
  ownJid: string,
  ownLid?: string,
): proto.Message {
  const id = envelope.targetMessageKey?.id;
  if (!id || id !== original.key?.id) throw new Error('Original message for edit was not found');
  const secret = messageBytes(original.message?.messageContextInfo?.messageSecret);
  const payload = messageBytes(envelope.encPayload);
  const iv = messageBytes(envelope.encIv);
  if (secret?.length !== 32 || !payload || payload.length < 16 || iv?.length !== 12) {
    throw new Error('Secret encrypted edit is missing valid encryption fields');
  }

  const author = sender(original.key, ownJid, ownLid);
  const editor = sender(editKey, ownJid, ownLid);
  const info = Buffer.from(`${id}${author}${editor}Message Edit`, 'utf8');
  const key = Buffer.from(hkdfSync('sha256', secret, Buffer.alloc(0), info, 32));
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(payload.subarray(-16));
  const plaintext = Buffer.concat([decipher.update(payload.subarray(0, -16)), decipher.final()]);
  return proto.Message.decode(plaintext);
}
