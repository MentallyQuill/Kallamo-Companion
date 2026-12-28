import { downloadBase64File, fileToBase64 } from './lib/file-transfer';

export async function importChapter(transfer) {
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.docx,.pdf,.txt,.md';
  const file = await new Promise(resolve => {
    picker.onchange = () => resolve(picker.files[0]);
    picker.oncancel = () => resolve(null);
    picker.click();
  });
  if (!file) return { canceled: true };
  if (file.size > 15 * 1024 * 1024) return { error: 'Choose a file under 15 MB.' };
  const extension = file.name.split('.').pop().toLowerCase();
  const baseName = file.name.replace(/\.[^.]+$/, '');
  if (['txt', 'md'].includes(extension)) return { kind: 'text', text: await file.text(), baseName };
  const data = await transfer({ operation: 'import', extension, contentBase64: await fileToBase64(file) });
  return { ...data, baseName };
}

export async function exportWord(transfer, operation, input) {
  const { contentBase64 } = await transfer({ operation, document: input });
  const name = (input.title || operation).replace(/[\\/:*?"<>|]/g, '_');
  downloadBase64File(name + '.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', contentBase64);
  return { success: true };
}

export async function printChapter(html) {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
  frame.style.cssText = 'position:fixed;width:1px;height:1px;left:-10px;top:-10px;border:0';
  const loaded = new Promise(resolve => { frame.onload = resolve; });
  frame.srcdoc = html;
  document.body.append(frame);
  try {
    await loaded;
    await frame.contentDocument.fonts.ready;
    frame.contentWindow.print();
    return { success: true };
  } finally { setTimeout(() => frame.remove(), 1000); }
}
