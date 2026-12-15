import * as vscode from 'vscode';

let editorPanel: vscode.WebviewPanel | undefined;

// Opens the table editor, it reads the rozes.style.rules setting once and writes it back on Save
export function openRuleEditor() {
    if (editorPanel) { editorPanel.reveal(); return; }
    editorPanel = vscode.window.createWebviewPanel(
        'rozesStyleRules', 'RoZES Style Rules', vscode.ViewColumn.Active,
        { enableScripts: true, retainContextWhenHidden: true });
    editorPanel.onDidDispose(() => { editorPanel = undefined; });

    const rules = vscode.workspace.getConfiguration('rozes.style').get<unknown[]>('rules', []);
    editorPanel.webview.html = page(rules);

    // the only message: the page sends its rows when Save is clicked
    editorPanel.webview.onDidReceiveMessage(async msg => {
        if (msg.type === 'save') {
            await vscode.workspace.getConfiguration('rozes.style')
                .update('rules', msg.rules, vscode.ConfigurationTarget.Global);
            vscode.window.showInformationMessage('Style rules saved');
        }
    });
}

// The rules are embedded in the page as JSON. The replace stops a "</script>" inside a rule from ending the script early.
// Keep backticks out of the HTML below, and the only dollar-brace is the one that inserts the rules.
const page = (rules: unknown[]) => `<!DOCTYPE html>
<html><head><meta charset="UTF-8">
<style>
  body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); padding: 16px; }
  table { border-collapse: collapse; }
  th, td { padding: 4px 6px; text-align: left; vertical-align: top; }
  input, select { background: var(--vscode-input-background); color: var(--vscode-input-foreground);
                  border: 1px solid var(--vscode-input-border, #888); padding: 3px; }
  input.bad { border-color: var(--vscode-inputValidation-errorBorder, red); }
  .err { color: var(--vscode-errorForeground); font-size: 12px; display: block; }
  button { background: var(--vscode-button-background); color: var(--vscode-button-foreground);
           border: none; padding: 5px 12px; cursor: pointer; margin-right: 6px; }
</style></head>
<body>
<h2>RoZES style rules</h2>
<p>Rows are checked from top to bottom and the first match is drawn. Custom rows come before the built-in ones.
Label, inputs and outputs are regexes matching the whole text, and <code>.*</code> means any.
<table>
  <thead><tr><th>Label (regex)</th><th>Inputs (regex)</th><th>Outputs (regex)</th><th>Display label</th><th>Color</th><th>Shape</th><th></th></tr></thead>
  <tbody id="rows"></tbody>
</table>
<p><button id="add">Add row</button><button id="save">Save</button></p>
<script>
const vscode = acquireVsCodeApi();
const COLORS = ['Black', 'Green', 'Red', 'Blue', 'Cyan', 'Yellow'];
const SHAPES = ['Box', 'Square', 'Circle', 'Triangle', 'Cup', 'Cap'];
const rows = document.getElementById('rows');

function isValid(pattern) {
  try { new RegExp('^(?:' + pattern + ')$'); return true; } catch (e) { return false; }
}
function textInput(value) {
  const i = document.createElement('input');
  i.value = value;
  i.addEventListener('input', validateAll);
  return i;
}
function dropdown(options, value) {
  const s = document.createElement('select');
  const match = options.find(o => o.toLowerCase() === value.toLowerCase());
  const all = match ? options : [...options, value];   // keeps a custom value such as a hex color
  for (const o of all) {
    const op = document.createElement('option');
    op.value = o; op.textContent = o;
    s.appendChild(op);
  }
  s.value = match ?? value;
  return s;
}
function addRow(r) {
  r = Object.assign({ label: '', inputs: '.*', outputs: '.*', newLabel: '', color: 'Green', shape: 'Box' }, r);
  const tr = document.createElement('tr');
  tr.fields = {
    label: textInput(r.label), inputs: textInput(r.inputs), outputs: textInput(r.outputs),
    newLabel: textInput(r.newLabel), color: dropdown(COLORS, r.color), shape: dropdown(SHAPES, r.shape),
  };
  for (const f of Object.values(tr.fields)) {
    const td = document.createElement('td'); td.appendChild(f); tr.appendChild(td);
  }
  const last = document.createElement('td');
  const del = document.createElement('button');
  del.textContent = 'Delete';
  del.addEventListener('click', () => { tr.remove(); saveRows(); });
  tr.err = document.createElement('span');
  tr.err.className = 'err';
  last.appendChild(del); last.appendChild(tr.err);
  tr.appendChild(last);
  rows.appendChild(tr);
  validateAll();
}
function validateAll() {
  for (const tr of rows.children) {
    const bad = [];
    for (const name of ['label', 'inputs', 'outputs']) {
      const ok = isValid(tr.fields[name].value);
      tr.fields[name].className = ok ? '' : 'bad';
      if (!ok) bad.push(name);
    }
    tr.err.textContent = bad.length ? 'Invalid regex in: ' + bad.join(', ') + '. This rule will be ignored.' : '';
  }
}
document.getElementById('add').addEventListener('click', () => addRow());
function saveRows() {
  const out = [];
  for (const tr of rows.children) {
    const f = tr.fields;
    if (f.label.value === '') continue;   // skip empty rows
    out.push({ label: f.label.value, inputs: f.inputs.value, outputs: f.outputs.value,
               newLabel: f.newLabel.value, color: f.color.value, shape: f.shape.value });
  }
  vscode.postMessage({ type: 'save', rules: out });
}
document.getElementById('save').addEventListener('click', saveRows);

const INITIAL = ${JSON.stringify(rules).replace(/</g, '\\u003c')};
for (const r of INITIAL) addRow(r);
</script>
</body></html>`;