import { readFile } from "node:fs/promises";

// Dependency-free helpers whose exports plain-script fixtures expect on window.
const SHARED_RUNTIMES = ["_snapshot", "_state", "_commands"];
const runtimes = new Map();

/** Supply shared dependency-free helpers to legacy plain-script browser fixtures. */
export async function readControllerSource(path, encoding) {
    let source = await readFile(path, encoding);

    for (const name of SHARED_RUNTIMES) {
        if (!source.includes(`${name}.js"`)) continue;

        const runtime = await sharedRuntime(name);
        const importLine = new RegExp(`^import .* from "\\.{1,2}/${name}\\.js";\\s*$`, "gm");
        source = source.replace(importLine, runtime);
    }

    return source;
}

function sharedRuntime(name) {
    if (!runtimes.has(name)) {
        runtimes.set(name, readFile(`resources/js/controllers/${name}.js`, "utf8").then((runtime) => {
            const names = [...runtime.matchAll(/export function (\w+)/g)].map((match) => match[1]);
            const flag = `hotwire${name.replace(/^_/, "").replace(/^\w/, (letter) => letter.toUpperCase())}TestRuntime`;

            return `(() => { if (window.${flag}) return;
                ${runtime.replace(/^export /gm, "")}
                Object.assign(window, { ${names.join(", ")} });
                window.${flag} = true;
            })();`;
        }));
    }

    return runtimes.get(name);
}
