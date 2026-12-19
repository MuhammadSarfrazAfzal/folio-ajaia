declare namespace Express {
  interface Request {
    user: number;
    doc: Record<string, import("node:sqlite").SQLOutputValue> & {
      id: number;
      owner: number;
      body: string;
      version: number;
    };
  }
}
