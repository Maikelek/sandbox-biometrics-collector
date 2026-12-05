const fs = require('fs');
const path = require('path');

const source = path.dirname(require.resolve('monaco-editor/package.json'));
const from = path.join(source, 'min', 'vs');
const to = path.join(__dirname, '..', 'public', 'monaco', 'vs');
const versionFile = path.join(__dirname, '..', 'public', 'monaco', 'VERSION');
const version = require('monaco-editor/package.json').version;

if (fs.existsSync(versionFile) && fs.readFileSync(versionFile, 'utf8').trim() === version) {
  console.log(`Monaco ${version} already copied.`);
  process.exit(0);
}

fs.rmSync(path.join(__dirname, '..', 'public', 'monaco'), { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true });
fs.writeFileSync(versionFile, version);
console.log(`Copied Monaco ${version} to public/monaco/vs`);
