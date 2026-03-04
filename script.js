(function () {
  'use strict';

  // PDF.js 3.x worker
  if (typeof pdfjsLib !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }

  const pdfCanvas = document.getElementById('pdfCanvas');
  const selectionCanvas = document.getElementById('selectionCanvas');
  const viewerContainer = document.getElementById('viewerContainer');
  const pageInfo = document.getElementById('pageInfo');
  const statusEl = document.getElementById('status');
  const pdfUpload = document.getElementById('pdfUpload');
  const prevPage = document.getElementById('prevPage');
  const nextPage = document.getElementById('nextPage');
  const applyToAll = document.getElementById('applyToAll');
  const exportPDFs = document.getElementById('exportPDFs');

  let pdfDoc = null;
  let currentPage = 1;
  let selection = null;
  let selectionPage = 0;
  let pagesNF = {};
  let pdfBytesGlobal = null;
  let isSelecting = false;
  let selectionStart = { x: 0, y: 0 };
  let selectionEnd = { x: 0, y: 0 };
  let renderTask = null;

  function setStatus(msg, type) {
    statusEl.textContent = msg;
    statusEl.className = 'status' + (type ? ' ' + type : '');
  }

  function getNormalizedRect(x1, y1, x2, y2) {
    return {
      x: Math.min(x1, x2),
      y: Math.min(y1, y2),
      width: Math.abs(x2 - x1),
      height: Math.abs(y2 - y1)
    };
  }

  function clearSelectionCanvas() {
    const ctx = selectionCanvas.getContext('2d');
    ctx.clearRect(0, 0, selectionCanvas.width, selectionCanvas.height);
  }

  function drawSelectionRect() {
    clearSelectionCanvas();
    if (!selection || selection.width <= 0 || selection.height <= 0) return;
    const ctx = selectionCanvas.getContext('2d');
    ctx.strokeStyle = 'red';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(selection.x, selection.y, selection.width, selection.height);
    ctx.setLineDash([]);
  }

  function renderPage() {
    if (!pdfDoc) return;
    const pageNum = currentPage;
    pdfDoc.getPage(pageNum).then(function (page) {
      const scale = 1.5;
      const viewport = page.getViewport({ scale: scale });
      pdfCanvas.width = viewport.width;
      pdfCanvas.height = viewport.height;
      selectionCanvas.width = viewport.width;
      selectionCanvas.height = viewport.height;
      selectionCanvas.style.width = viewport.width + 'px';
      selectionCanvas.style.height = viewport.height + 'px';

      if (renderTask && typeof renderTask.cancel === 'function') renderTask.cancel();
      renderTask = page.render({
        canvasContext: pdfCanvas.getContext('2d'),
        viewport: viewport
      });
      renderTask.promise.then(
        function () {
          renderTask = null;
          pageInfo.textContent = 'Página ' + currentPage + ' de ' + pdfDoc.numPages;
          clearSelectionCanvas();
          if (selection && selectionPage === currentPage) drawSelectionRect();
        },
        function (err) {
          if (err && err.name !== 'RenderingCancelled') setStatus('Erro ao renderizar: ' + err.message, 'error');
          renderTask = null;
        }
      );
    }).catch(function (err) {
      setStatus('Erro ao carregar página: ' + err.message, 'error');
    });
  }

  function runOCROnSelection(callback) {
    if (!selection || selection.width < 5 || selection.height < 5) {
      setStatus('Selecione uma área válida.', 'error');
      if (callback) callback(null);
      return;
    }
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = selection.width;
    tempCanvas.height = selection.height;
    const ctx = tempCanvas.getContext('2d');
    ctx.drawImage(
      pdfCanvas,
      selection.x, selection.y, selection.width, selection.height,
      0, 0, selection.width, selection.height
    );
    setStatus('Rodando OCR...', 'busy');
    Tesseract.recognize(tempCanvas, 'por+eng', {
      logger: function (m) {
        if (m.status === 'recognizing text') setStatus('OCR: ' + (m.progress * 100).toFixed(0) + '%', 'busy');
      }
    }).then(function (result) {
      const text = (result.data && result.data.text) ? result.data.text : '';
      const numbers = text.replace(/\s+/g, ' ').match(/\d[\d.\-/]*\d|\d+/g) || [];
      const nf = numbers.length ? numbers.join(' ').replace(/\D/g, '').slice(0, 20) || numbers[0] : null;
      setStatus('OCR concluído. Número extraído: ' + (nf || '(nenhum)'), nf ? 'success' : 'error');
      if (callback) callback(nf);
    }).catch(function (err) {
      setStatus('Erro no OCR: ' + (err.message || err), 'error');
      if (callback) callback(null);
    });
  }

  function onMouseDown(e) {
    if (!pdfDoc) return;
    const rect = selectionCanvas.getBoundingClientRect();
    const scaleX = selectionCanvas.width / rect.width;
    const scaleY = selectionCanvas.height / rect.height;
    selectionStart = { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
    selectionEnd = { x: selectionStart.x, y: selectionStart.y };
    isSelecting = true;
    selection = getNormalizedRect(selectionStart.x, selectionStart.y, selectionEnd.x, selectionEnd.y);
    drawSelectionRect();
  }

  function onMouseMove(e) {
    if (!isSelecting) return;
    const rect = selectionCanvas.getBoundingClientRect();
    const scaleX = selectionCanvas.width / rect.width;
    const scaleY = selectionCanvas.height / rect.height;
    selectionEnd = { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
    selection = getNormalizedRect(selectionStart.x, selectionStart.y, selectionEnd.x, selectionEnd.y);
    drawSelectionRect();
  }

  function onMouseUp() {
    if (!isSelecting) return;
    isSelecting = false;
    if (selection.width >= 5 && selection.height >= 5) {
      selectionPage = currentPage;
      runOCROnSelection(function (nf) {
        if (nf) pagesNF[currentPage] = nf;
      });
    }
  }

  selectionCanvas.addEventListener('mousedown', onMouseDown);
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mouseup', onMouseUp);

  prevPage.addEventListener('click', function () {
    if (!pdfDoc || currentPage <= 1) return;
    currentPage--;
    renderPage();
  });

  nextPage.addEventListener('click', function () {
    if (!pdfDoc || currentPage >= pdfDoc.numPages) return;
    currentPage++;
    renderPage();
  });

  applyToAll.addEventListener('click', function () {
    if (!pdfDoc || !selection) {
      setStatus('Selecione uma área na página atual primeiro.', 'error');
      return;
    }
    setStatus('Aplicando OCR em todas as páginas...', 'busy');
    const total = pdfDoc.numPages;
    let done = 0;
    let lastNF = null;
    function processPage(pageNum) {
      if (pageNum > total) {
        setStatus('Todas as páginas processadas. Números: ' + JSON.stringify(pagesNF), 'success');
        exportPDFs.disabled = !pdfBytesGlobal;
        return;
      }
      pdfDoc.getPage(pageNum).then(function (page) {
        const scale = 1.5;
        const viewport = page.getViewport({ scale: scale });
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = viewport.width;
        tempCanvas.height = viewport.height;
        const ctx = tempCanvas.getContext('2d');
        page.render({
          canvasContext: ctx,
          viewport: viewport
        }).promise.then(function () {
          const cropCanvas = document.createElement('canvas');
          cropCanvas.width = selection.width;
          cropCanvas.height = selection.height;
          const cropCtx = cropCanvas.getContext('2d');
          cropCtx.drawImage(
            tempCanvas,
            selection.x, selection.y, selection.width, selection.height,
            0, 0, selection.width, selection.height
          );
          return Tesseract.recognize(cropCanvas, 'por+eng');
        }).then(function (result) {
          const text = (result.data && result.data.text) ? result.data.text : '';
          const numbers = text.replace(/\s+/g, ' ').match(/\d[\d.\-/]*\d|\d+/g) || [];
          let nf = null;
          if (numbers.length) {
            nf = numbers.join(' ').replace(/\D/g, '').slice(0, 20) || numbers[0];
            lastNF = nf;
          } else if (lastNF) {
            // página de continuação da NF anterior
            nf = lastNF;
          } else {
            nf = 'sem-numero';
          }
          pagesNF[pageNum] = nf;
          done++;
          setStatus('OCR página ' + done + '/' + total + ' (NF: ' + nf + ')', 'busy');
          processPage(pageNum + 1);
        }).catch(function (err) {
          pagesNF[pageNum] = 'erro-' + pageNum;
          done++;
          setStatus('Erro na página ' + pageNum + ': ' + (err.message || err), 'busy');
          processPage(pageNum + 1);
        });
      });
    }
    processPage(1);
  });

  exportPDFs.addEventListener('click', async function () {
    if (!pdfBytesGlobal || !pdfDoc) {
      setStatus('Carregue o PDF e aplique em todas as páginas antes de exportar.', 'error');
      return;
    }
    setStatus('Exportando PDFs...', 'busy');
    try {
      const { PDFDocument } = PDFLib;
      const src = await PDFDocument.load(pdfBytesGlobal);
      const total = pdfDoc.numPages;
      // Agrupa páginas pelo mesmo número de NF para gerar um PDF por NF
      const nfGroups = {};
      for (let i = 1; i <= total; i++) {
        let nf = pagesNF[i];
        if (!nf || nf === 'sem-numero') {
          nf = 'pagina-' + i;
        }
        if (!nfGroups[nf]) {
          nfGroups[nf] = [];
        }
        // pdf-lib usa índice de página baseado em zero
        nfGroups[nf].push(i - 1);
      }

      const nfKeys = Object.keys(nfGroups);
      for (const nf of nfKeys) {
        const pageIndices = nfGroups[nf];
        const newPdf = await PDFDocument.create();
        const copiedPages = await newPdf.copyPages(src, pageIndices);
        copiedPages.forEach(function (p) {
          newPdf.addPage(p);
        });
        const bytes = await newPdf.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'NF-' + nf + '.pdf';
        a.click();
        URL.revokeObjectURL(a.href);
      }
      setStatus('Exportados ' + nfKeys.length + ' arquivos NF-<numero>.pdf', 'success');
    } catch (err) {
      setStatus('Erro ao exportar: ' + (err.message || err), 'error');
    }
  });

  pdfUpload.addEventListener('change', function () {
    const file = this.files[0];
    if (!file) return;
    setStatus('Carregando PDF...', 'busy');
    const fileReader = new FileReader();
    fileReader.onload = function () {
      const typedArray = new Uint8Array(fileReader.result);
      pdfBytesGlobal = typedArray.slice(0);
      pdfjsLib.getDocument({ data: typedArray }).promise.then(function (doc) {
        pdfDoc = doc;
        currentPage = 1;
        selection = null;
        selectionPage = 0;
        pagesNF = {};
        prevPage.disabled = false;
        nextPage.disabled = doc.numPages <= 1;
        applyToAll.disabled = false;
        exportPDFs.disabled = true;
        clearSelectionCanvas();
        renderPage();
        setStatus('PDF carregado: ' + doc.numPages + ' página(s). Selecione a área do número da NF.', 'success');
      }).catch(function (err) {
        setStatus('Erro ao abrir PDF: ' + (err.message || err), 'error');
      });
    };
    fileReader.readAsArrayBuffer(file);
    this.value = '';
  });
})();
