const { app, BrowserWindow } = require('electron')
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs')
const { dirname, join } = require('node:path')

// Draws every app icon from the two SVG logos in branding/. The smallest sizes have their own, simpler drawing.
const root = join(__dirname, '..')
const logo = readFileSync(join(root, 'branding/mkhedari-icon.svg')).toString('base64')
const small = readFileSync(join(root, 'branding/mkhedari-icon-small.svg')).toString('base64')
const iconSizes = [16, 20, 24, 32, 40, 48, 64, 128, 256]

const draw = (svg, size) => `new Promise((resolve, reject) => {
  const image = new Image()
  image.onerror = () => reject(new Error('Could not draw the logo.'))
  image.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = ${size}
    canvas.getContext('2d').drawImage(image, 0, 0, ${size}, ${size})
    resolve(canvas.toDataURL('image/png').split(',')[1])
  }
  image.src = 'data:image/svg+xml;base64,${svg}'
})`

// An .ico file is a small directory followed by one PNG for each size.
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach(({ size, png }, index) => {
    const at = 6 + 16 * index
    header.writeUInt8(size % 256, at)
    header.writeUInt8(size % 256, at + 1)
    header.writeUInt16LE(1, at + 4)
    header.writeUInt16LE(32, at + 6)
    header.writeUInt32LE(png.length, at + 8)
    header.writeUInt32LE(offset, at + 12)
    offset += png.length
  })
  return Buffer.concat([header, ...images.map(image => image.png)])
}

app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false })
  await window.loadURL('about:blank')
  const render = async size => Buffer.from(await window.webContents.executeJavaScript(draw(size <= 24 ? small : logo, size)), 'base64')
  const save = (file, data) => {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), data)
  }

  save('branding/mkhedari-icon.png', await render(1024))
  save('build/icon.png', await render(512))
  save('public/icon.png', await render(64))
  const images = []
  for (const size of iconSizes) images.push({ size, png: await render(size) })
  save('build/icon.ico', ico(images))
  app.quit()
}).catch(error => {
  console.error(error.message)
  app.exit(1)
})
