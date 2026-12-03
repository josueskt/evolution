export function deserializeMessageBuffers(obj: any): any {
  if (obj === null || obj === undefined) {
    return obj;
  }

  if (typeof obj === 'object' && !Array.isArray(obj) && !Buffer.isBuffer(obj)) {
    const keys = Object.keys(obj);
    const isIndexedObject = keys.every((key) => !isNaN(Number(key)));

    if (isIndexedObject && keys.length > 0) {
      const values = keys.sort((a, b) => Number(a) - Number(b)).map((key) => obj[key]);
      return new Uint8Array(values);
    }
  }

  if (Buffer.isBuffer(obj)) {
    return new Uint8Array(obj);
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => deserializeMessageBuffers(item));
  }

  if (typeof obj === 'object') {
    const converted: any = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        converted[key] = deserializeMessageBuffers(obj[key]);
      }
    }
    return converted;
  }

  return obj;
}
