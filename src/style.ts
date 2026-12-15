export type Shape = 'box' | 'square' | 'circle' | 'triangle' | 'cap' | 'cup';
export type BoxStyle = { shape: Shape; color: string, text: string };
export const FONT_SCALE = 0.3 * 0.6;

type Row = [label: string, inputs: string, outputs: string, newLabel: string, shape: string, color: string];
const TABLE: Row[] = [
    ['Z',     '0',  '2',  '',   'Cup',    'Black'],
    ['Z',     '2',  '0',  '',   'Cap',    'Black'],
    ['X',     '0',  '2',  '',   'Cup',    'Black'],
    ['X',     '2',  '0',  '',   'Cap',    'Black'],
    ['Z(.*)', '.*', '.*', '$1', 'Circle', 'Green'],
    ['X(.*)', '.*', '.*', '$1', 'Circle', 'Red'],
    ['H',     '.*', '.*', '',   'Square',    'Yellow'],
    // test words for the benchmark files, could delete later by changing benchmarks
    ['circle.*',   '.*', '.*', '', 'Circle',   'Green'],
    ['square.*',   '.*', '.*', '', 'Square',   'Red'],
    ['triangle.*', '.*', '.*', '', 'Triangle', 'Blue'],
];

const COLORS: Record<string, string> = {
    Black: '#000000', Green: '#98fb98', Red: '#ff2c2c', Blue: '#4169e1', Cyan: '#ccccff', Yellow: '#e8e337'
};
const SHAPES: Record<string, Shape> = {
    box: 'box', square: 'square', circle: 'circle', triangle: 'triangle', cup: 'cup', cap: 'cap',
};

export type UserRule = {
    label: string; inputs?: string; outputs?: string;
    newLabel?: string; shape: string; color?: string;
};

type Rule = {
    label: RegExp; inputs: RegExp; outputs: RegExp;
    newLabel: string; shape: Shape; color: string;
};

const whole = (pattern: string) => new RegExp(`^(?:${pattern})$`); //regex syntax

// can throw if a pattern is not a valid regex
function compileRow([label, inputs, outputs, newLabel, shape, color]: Row): Rule {
    return {
        label: whole(label), inputs: whole(inputs), outputs: whole(outputs), newLabel,
        shape: SHAPES[shape.toLowerCase()] ?? 'box' as Shape,
        color: COLORS[color] ?? color,
    };
}

const BUILTIN_RULES = TABLE.map(compileRow);
let rules: Rule[] = BUILTIN_RULES;

// Install the user's rules from VS Code settings, they are checked before the built-in ones, so this is the other compilation
// A bad rule is skipped and its problem is returned so it can be shown to the user
export function setUserRules(user: UserRule[]): string[] {
    const compiled: Rule[] = [];
    const problems: string[] = [];
    for (const [n, u] of user.entries()) {
        try {
            if (typeof u?.label !== 'string' || typeof u?.shape !== 'string') {
                throw new Error('needs a "label" and a "shape"');
            }
            const fields: [string, string][] = [
                ['label', u.label], ['inputs', u.inputs ?? '.*'], ['outputs', u.outputs ?? '.*'],
            ];
            for (const [name, pattern] of fields) {
                try { whole(pattern); }
                catch { throw new Error(`the ${name} regex "${pattern}" is not valid`); }
            }
            compiled.push(compileRow([u.label, u.inputs ?? '.*', u.outputs ?? '.*',
                                      u.newLabel ?? '', u.shape, u.color ?? '#ccccff']));
        } catch (e) {
            problems.push(`row ${n + 1}: ${e instanceof Error ? e.message : e}`);
        }
    }
    rules = [...compiled, ...BUILTIN_RULES];
    return problems;
}

export function styleFor(label: string, inputs: number, outputs: number): BoxStyle {
    for (const r of rules) {
        if (r.label.test(label) && r.inputs.test(String(inputs)) && r.outputs.test(String(outputs))) {
            const text = r.newLabel === '' ? label : label.replace(r.label, r.newLabel);
            return { shape: r.shape, color: r.color, text: text.trim() };
        }
    }
    //default is cyan rectangle
    return { shape: 'box', color: '#ccccff', text: label };
}