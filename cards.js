// Render at a fixed reading size, independent of the viewport and the current theme.
async function saveCards(rows) {
  if (!rows.length) return
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const width = 1080, maxHeight = 3200, top = 180, gap = 32, inset = 76
  const green = '#09674d', ink = '#163b33', muted = '#546d66', red = '#ac392e'
  const family = 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'
  const font = (size, bold) => (bold ? '700 ' : '400 ') + size + 'px ' + family

  function lines(value, size, limit, bold = false) {
    ctx.font = font(size, bold)
    const result = []
    for (const block of value.split('\n')) {
      let line = ''
      // Keep closing punctuation and short Latin words with the preceding text.
      const tokens = block.match(/(?:[（(“《]?(?:[A-Za-z0-9]{1,20}|.))[，。！？；：、,.!?;:）)”》]*/gu) || []
      for (const token of tokens) {
        if (line && ctx.measureText(line + token).width > limit) {
          result.push(line)
          line = ''
        }
        line += token
      }
      result.push(line)
    }
    return result
  }

  // Size the entire question before starting a page. Never split an explanation off.
  const pages = []
  for (const { id, index, answer } of rows) {
    const x = B[id]
    const question = lines(x.q, 44, width - 2 * inset, true)
    const options = x.o.map((value, i) => ({
      label: letters[i], body: lines(value, 38, width - 2 * inset - 106)
    }))
    const explanation = lines(x.e || hint(x, answer ?? x.a), 37, width - 2 * inset)
    const height = 115 + question.length * 64 + 24 +
      options.reduce((h, o) => h + o.body.length * 54 + 34, 0) +
      152 + explanation.length * 54 + 46
    let page = pages[pages.length - 1]
    if (!page || page.height + height + gap > maxHeight) {
      page = { items: [], height: top }
      pages.push(page)
    }
    page.items.push({ x, index, answer, question, options, explanation, height })
    page.height += height + gap
  }

  function box(x, y, w, h, r, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    // arcTo works on older versions of iPadOS without roundRect.
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.fill()
  }

  function text(value, x, y, size, color, bold = false, align = 'left') {
    ctx.font = font(size, bold)
    ctx.textBaseline = 'middle'
    ctx.textAlign = align
    ctx.fillStyle = color
    ctx.fillText(value, x, y)
  }

  function drawCard({ x, index, answer, question, options, explanation, height }, y) {
    box(gap, y, width - gap * 2, height, 36, 'white')
    text('第 ' + index + ' 题', inset, y + 58, 36, green, true)
    text('第 ' + x.c + ' 章   /   ' + types[x.t] + '   /   ' + points[x.t] + ' 分',
      width - inset, y + 58, 32, muted, false, 'right')
    y += 115
    for (const line of question) {
      text(line, inset, y + 32, 44, ink, true)
      y += 64
    }
    y += 24
    for (const { label, body } of options) {
      const correct = x.a.includes(label), wrong = !correct && answer?.includes(label)
      const h = body.length * 54 + 22
      if (correct || wrong) box(inset, y, width - 2 * inset, h, 16, correct ? '#def6e9' : '#ffebe6')
      box(inset + 12, y + 11, 54, 54, 12, correct ? green : wrong ? red : '#eef2f0')
      text(label, inset + 39, y + 38, 32, correct || wrong ? 'white' : muted, true, 'center')
      body.forEach((line, i) => text(line, inset + 86, y + 38 + i * 54, 38, correct ? green : wrong ? red : ink))
      y += h + 12
    }
    text('我的答案  ' + (answer == null ? '无记录' : answer || '未答'), inset, y + 47, 35, red, true)
    text('正确答案  ' + x.a, width - inset, y + 47, 35, green, true, 'right')
    box(inset, y + 96, width - 2 * inset, 2, 1, '#dbe7e2')
    text('解析', inset, y + 131, 32, green, true)
    explanation.forEach((line, i) => text(line, inset, y + 179 + i * 54, 37, muted))
  }

  const files = []
  canvas.width = width
  for (const [i, page] of pages.entries()) {
    canvas.height = page.height
    ctx.fillStyle = '#edf4f0'
    ctx.fillRect(0, 0, width, page.height)
    ctx.fillStyle = '#104a3f'
    ctx.fillRect(0, 0, width, 148)
    text('拾穗', inset, 72, 46, '#f0d586', true)
    text('错题复习', inset + 130, 72, 46, 'white', true)
    text((i + 1) + '  /  ' + pages.length, width - inset, 72, 38, 'white', true, 'right')
    let y = top
    for (const item of page.items) {
      drawCard(item, y)
      y += item.height + gap
    }
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
    if (!png) throw new Error('无法生成图片')
    files.push(new File([png], '拾穗-错题-' + String(i + 1).padStart(2, '0') + '.png', { type: 'image/png' }))
  }
  canvas.height = 0

  if (navigator.maxTouchPoints && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files })
      return
    } catch (error) {
      if (error.name === 'AbortError') return
      // Sharing can expire while encoding large exams. Download a single archive instead.
    }
  }
  const download = document.createElement('a')
  download.href = URL.createObjectURL(files.length === 1 ? files[0] : await quizImageZip(files))
  download.download = files.length === 1 ? files[0].name : '拾穗-错题复习.zip'
  document.body.append(download)
  download.click()
  download.remove()
  setTimeout(() => URL.revokeObjectURL(download.href), 60000)
}

// ZIP "store" mode: PNGs are already compressed. One download avoids browser
// blocks on repeated downloads. Retain the original blobs to keep memory bounded.
async function quizImageZip(files) {
  const data = [], directory = []
  const table = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let bit = 0; bit < 8; bit++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0)
    return n
  })
  let offset = 0
  for (const file of files) {
    let crc = 0xffffffff
    for (const byte of new Uint8Array(await file.arrayBuffer())) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8)
    const name = new TextEncoder().encode(file.name)
    const header = new DataView(new ArrayBuffer(30))
    header.setUint32(0, 0x04034b50, true)
    header.setUint16(4, 20, true)
    header.setUint16(6, 0x800, true) // UTF-8 names
    header.setUint16(12, 33, true) // DOS date 1980-01-01
    header.setUint32(14, ~crc, true)
    header.setUint32(18, file.size, true)
    header.setUint32(22, file.size, true)
    header.setUint16(26, name.length, true)
    data.push(header, name, file)

    const entry = new DataView(new ArrayBuffer(46))
    entry.setUint32(0, 0x02014b50, true)
    entry.setUint16(4, 20, true)
    new Uint8Array(entry.buffer, 6).set(new Uint8Array(header.buffer, 4))
    entry.setUint32(42, offset, true)
    directory.push(entry, name)
    offset += header.byteLength + name.length + file.size
  }
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, directory.reduce((size, part) => size + part.byteLength, 0), true)
  end.setUint32(16, offset, true)
  return new Blob([...data, ...directory, end], { type: 'application/zip' })
}
