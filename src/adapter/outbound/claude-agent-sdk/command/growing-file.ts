import { closeSync, openSync, readSync } from "node:fs";
import { StringDecoder } from "node:string_decoder";

const CHUNK_BYTES = 65_536;

export class GrowingFile {
  private readonly decoder = new StringDecoder("utf8");
  private position = 0;

  constructor(private readonly path: string) {}

  readNew(): string {
    let file: number | undefined;
    let text = "";
    try {
      file = openSync(this.path, "r");
      const buffer = Buffer.alloc(CHUNK_BYTES);
      let length = readSync(file, buffer, 0, CHUNK_BYTES, this.position);
      while (length > 0) {
        this.position += length;
        text += this.decoder.write(buffer.subarray(0, length));
        length = readSync(file, buffer, 0, CHUNK_BYTES, this.position);
      }
    } catch {
      return text;
    } finally {
      if (file !== undefined) {
        closeSync(file);
      }
    }
    return text;
  }
}
