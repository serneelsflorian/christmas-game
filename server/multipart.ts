// A minimal multipart/form-data parser for the admin's photo form (one file plus a few text
// fields). The whole body is read into memory first, so the caller must cap its size.

export interface MultipartFile {
  filename: string;
  data: Buffer;
}

export interface MultipartForm {
  fields: Map<string, string>;
  files: Map<string, MultipartFile>;
}

export class MultipartError extends Error {}

/** The boundary from a Content-Type header, or null when it is not multipart/form-data. */
export function multipartBoundary(contentType: string | undefined): string | null {
  const raw = contentType ?? '';
  if (raw.split(';')[0].trim().toLowerCase() !== 'multipart/form-data') return null;
  const m = /;\s*boundary=(?:"([^"]{1,70})"|([^\s;"]{1,70}))/i.exec(raw);
  return m ? (m[1] ?? m[2]) : null;
}

function headerParam(header: string, name: string): string | null {
  const m = new RegExp(`;\\s*${name}="([^"]*)"`, 'i').exec(header) ?? new RegExp(`;\\s*${name}=([^\\s;]+)`, 'i').exec(header);
  return m ? m[1] : null;
}

export function parseMultipart(body: Buffer, boundary: string, limits = { parts: 10, fieldBytes: 16 * 1024 }): MultipartForm {
  const fields = new Map<string, string>();
  const files = new Map<string, MultipartFile>();
  const delim = Buffer.from(`--${boundary}`, 'latin1');
  let pos = body.indexOf(delim);
  if (pos !== 0) throw new MultipartError('Malformed form data.');
  let parts = 0;
  for (;;) {
    pos += delim.length;
    if (body.subarray(pos, pos + 2).toString('latin1') === '--') break; // closing delimiter
    if (body.subarray(pos, pos + 2).toString('latin1') !== '\r\n') throw new MultipartError('Malformed form data.');
    pos += 2;
    if (++parts > limits.parts) throw new MultipartError('Too many form fields.');
    const headEnd = body.indexOf('\r\n\r\n', pos, 'latin1');
    if (headEnd === -1) throw new MultipartError('Malformed form data.');
    const head = body.subarray(pos, headEnd).toString('utf8');
    const next = body.indexOf(Buffer.concat([Buffer.from('\r\n', 'latin1'), delim]), headEnd + 4);
    if (next === -1) throw new MultipartError('Malformed form data.');
    const data = body.subarray(headEnd + 4, next);
    const disposition = head.split('\r\n').find((line) => /^content-disposition:/i.test(line)) ?? '';
    const name = headerParam(disposition, 'name');
    if (!/^content-disposition:\s*form-data/i.test(disposition) || name === null) {
      throw new MultipartError('Malformed form data.');
    }
    const filename = headerParam(disposition, 'filename');
    if (filename !== null) {
      if (!files.has(name)) files.set(name, { filename, data });
    } else {
      if (data.length > limits.fieldBytes) throw new MultipartError('A form field is too long.');
      if (!fields.has(name)) fields.set(name, data.toString('utf8'));
    }
    pos = next + 2;
  }
  return { fields, files };
}
