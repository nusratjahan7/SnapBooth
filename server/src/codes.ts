import { customAlphabet } from "nanoid";
import {
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
} from "../../lib/together/protocol.ts";

const generate = customAlphabet(ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH);

/** Allocate a code that is not already in use. */
export function newRoomCode(isTaken: (code: string) => boolean): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const code = generate();
    if (!isTaken(code)) return code;
  }
  throw new Error("Could not allocate a room code.");
}
