const cloud = require('wx-server-sdk');
const mammoth = require('mammoth');
const pdfParse = require('pdf-parse');
const XLSX = require('xlsx');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

function getFileExtension(fileName) {
  const match = String(fileName || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  return match ? match[1] : '';
}

function normalizeText(text) {
  return String(text || '')
    .replace(/\r/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function sheetToText(sheet) {
  const rows = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    raw: false
  });

  return rows
    .map((row) => row.map((cell) => String(cell || '').trim()).join('\t').trim())
    .filter(Boolean)
    .join('\n');
}

async function parseDocx(buffer) {
  const result = await mammoth.extractRawText({ buffer });
  return normalizeText(result.value);
}

async function parsePdf(buffer) {
  const result = await pdfParse(buffer);
  return normalizeText(result.text);
}

async function parseWorkbook(buffer) {
  const workbook = XLSX.read(buffer, {
    type: 'buffer'
  });

  return workbook.SheetNames
    .map((sheetName) => sheetToText(workbook.Sheets[sheetName]))
    .filter(Boolean)
    .join('\n\n');
}

async function parseFileBuffer(buffer, extension) {
  if (extension === 'docx') {
    return parseDocx(buffer);
  }

  if (extension === 'pdf') {
    return parsePdf(buffer);
  }

  if (extension === 'xlsx' || extension === 'xls') {
    return parseWorkbook(buffer);
  }

  throw new Error('暂不支持这种文件格式');
}

exports.main = async (event) => {
  if (event.action !== 'parseFile') {
    return {
      success: false,
      message: '未知操作'
    };
  }

  const fileID = String(event.fileID || '').trim();
  const extension = String(event.extension || getFileExtension(event.fileName || '')).toLowerCase();

  if (!fileID) {
    return {
      success: false,
      message: '缺少文件标识'
    };
  }

  if (!['pdf', 'docx', 'xlsx', 'xls'].includes(extension)) {
    return {
      success: false,
      message: '当前云解析仅支持 pdf、docx、xlsx、xls'
    };
  }

  try {
    const downloadResult = await cloud.downloadFile({
      fileID
    });
    const text = await parseFileBuffer(downloadResult.fileContent, extension);

    return {
      success: !!text,
      text,
      message: text ? '' : '未提取到可识别文本'
    };
  } catch (error) {
    return {
      success: false,
      message: error && error.message ? error.message : '解析失败'
    };
  } finally {
    try {
      await cloud.deleteFile({
        fileList: [fileID]
      });
    } catch (error) {
      console.warn('Delete uploaded import file failed:', error);
    }
  }
};
