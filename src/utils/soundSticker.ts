import { proto } from 'baileys';
import { Reader } from 'protobufjs/minimal';

type SoundStickerMessage = proto.Message.IStickerMessage & { audioMessage?: proto.Message.IAudioMessage };
type SoundStickerContent = proto.IMessage & {
  audioStickerMessage?: { message?: proto.IMessage & { stickerMessage?: SoundStickerMessage } };
};

function fieldBytes(
  input: Reader | Uint8Array,
  length: number | undefined,
  fieldNumber: number,
): Uint8Array | undefined {
  const start = input instanceof Uint8Array ? 0 : input.pos;
  const buffer = input instanceof Uint8Array ? input : input.buf;
  const end = length === undefined ? (input instanceof Uint8Array ? input.length : input.len) : start + length;
  const reader = Reader.create(buffer.subarray(start, end));
  let value: Uint8Array | undefined;
  while (reader.pos < reader.len) {
    const tag = reader.uint32();
    if (tag >>> 3 === fieldNumber && (tag & 7) === 2) {
      value = reader.bytes();
    } else {
      reader.skipType(tag & 7);
    }
  }
  return value;
}

let installed = false;

export function installSoundStickerDecoder(): void {
  if (installed) return;
  installed = true;

  // Baileys rc.9 omits these fields from its generated protobuf schema.
  const decodeMessage = proto.Message.decode;
  proto.Message.decode = (reader, length) => {
    const soundSticker = fieldBytes(reader, length, 134);
    const message = decodeMessage(reader, length);
    if (soundSticker) {
      Object.assign(message, { audioStickerMessage: proto.Message.FutureProofMessage.decode(soundSticker) });
    }
    return message;
  };

  const decodeSticker = proto.Message.StickerMessage.decode;
  proto.Message.StickerMessage.decode = (reader, length) => {
    const audio = fieldBytes(reader, length, 26);
    const sticker = decodeSticker(reader, length);
    if (audio) Object.assign(sticker, { audioMessage: proto.Message.AudioMessage.decode(audio) });
    return sticker;
  };
}

export function normalizeSoundSticker(message: proto.IMessage): proto.IMessage {
  const { audioStickerMessage, ...outer } = message as SoundStickerContent;
  if (!audioStickerMessage?.message?.stickerMessage) return message;
  const sticker = audioStickerMessage.message.stickerMessage;
  return {
    ...outer,
    ...audioStickerMessage.message,
    stickerMessage: sticker.audioMessage ? { ...sticker, audioMessage: { ...sticker.audioMessage } } : sticker,
    messageContextInfo: message.messageContextInfo ?? audioStickerMessage.message.messageContextInfo,
  };
}
