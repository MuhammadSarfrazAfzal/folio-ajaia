declare namespace Express {
  interface Request {
    user: number | string;
    doc: {
      members: (number | string)[];
      id: number;
      owner: number | string;
      body: string;
      version: number;
    };
  }
}
