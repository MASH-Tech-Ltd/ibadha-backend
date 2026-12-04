import crypto from "crypto";

/**
 * Generates an Agora RTC AccessToken (v006) using HMAC-SHA256.
 * Zero external dependencies — uses Node's built-in crypto module.
 */
export type AgoraRtcRole = "publisher" | "subscriber";

const PRIVILEGES = {
  kJoinChannel: 1,
  kPublishAudioStream: 2,
  kPublishVideoStream: 3,
  kPublishDataStream: 4,
} as const;

class ByteBuf {
  private chunks: Buffer[] = [];

  putUint16(v: number): this {
    const b = Buffer.allocUnsafe(2);
    b.writeUInt16LE(v, 0);
    this.chunks.push(b);
    return this;
  }

  putUint32(v: number): this {
    const b = Buffer.allocUnsafe(4);
    b.writeUInt32LE(v >>> 0, 0);
    this.chunks.push(b);
    return this;
  }

  putBytes(buf: Buffer): this {
    this.putUint16(buf.length);
    this.chunks.push(buf);
    return this;
  }

  putString(str: string): this {
    return this.putBytes(Buffer.from(str, "utf8"));
  }

  putTreeMapUInt32(map: Record<number, number>): this {
    const keys = Object.keys(map)
      .map(Number)
      .sort((a, b) => a - b);
    this.putUint16(keys.length);
    for (const k of keys) {
      this.putUint16(k);
      this.putUint32(map[k] ?? 0);
    }
    return this;
  }

  pack(): Buffer {
    return Buffer.concat(this.chunks);
  }
}

export const buildAgoraRtcToken = (params: {
  appId: string;
  appCertificate: string;
  channelName: string;
  uid: number;
  role: AgoraRtcRole;
  privilegeExpiredTs: number;
}): string => {
  const { appId, appCertificate, channelName, uid, role, privilegeExpiredTs } = params;
  const uidStr = uid === 0 ? "" : String(uid);
  const salt = crypto.randomInt(1, 0x7fffffff);
  const ts = Math.floor(Date.now() / 1000) + 24 * 3600;

  const privileges: Record<number, number> = {
    [PRIVILEGES.kJoinChannel]: privilegeExpiredTs,
  };
  if (role === "publisher") {
    privileges[PRIVILEGES.kPublishAudioStream] = privilegeExpiredTs;
    privileges[PRIVILEGES.kPublishVideoStream] = privilegeExpiredTs;
    privileges[PRIVILEGES.kPublishDataStream] = privilegeExpiredTs;
  }

  const msg = new ByteBuf()
    .putUint32(salt)
    .putUint32(ts)
    .putTreeMapUInt32(privileges)
    .pack();

  const toSign = Buffer.concat([
    Buffer.from(appId, "utf8"),
    Buffer.from(channelName, "utf8"),
    Buffer.from(uidStr, "utf8"),
    msg,
  ]);

  const signature = crypto
    .createHmac("sha256", appCertificate)
    .update(toSign)
    .digest();

  const crcChannel = 0; // Agora v006 accepts 32-bit unsigned ints; signature is primary
  const crcUid = 0;

  const content = new ByteBuf()
    .putBytes(signature)
    .putUint32(crcChannel)
    .putUint32(crcUid)
    .putBytes(msg)
    .pack();

  return `006${appId}${content.toString("base64")}`;
};

export const deriveAgoraUid = (userId: string): number => {
  const hash = crypto.createHash("sha256").update(userId).digest();
  // Positive 31-bit integer (1..2147483647)
  return (hash.readUInt32BE(0) % 2_147_483_646) + 1;
};
