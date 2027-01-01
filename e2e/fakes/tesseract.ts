// Stands in for OCR: the "photo" a test uploads is a text file, and reading it
// returns that text. Each line is drawn as tall as the number before "|".
const read = async (file: File) => {
  const text = await file.text();
  let y = 0;
  const lines = text.split('\n').map((raw) => {
    const [, height = '10', words = raw] = raw.match(/^(\d+)\|(.*)$/) ?? [];
    const bbox = { x0: 0, y0: y, x1: 100, y1: y + Number(height) };
    y = bbox.y1 + 50;
    return { text: words, bbox };
  });
  return { data: { text, lines } };
};

export const PSM = { AUTO: '3' };
export const createWorker = async () => ({
  setParameters: async () => {},
  recognize: read,
  terminate: async () => {},
});
export default { recognize: read };
