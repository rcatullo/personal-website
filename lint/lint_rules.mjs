import path from 'node:path';

export const verbs = [
  'add', 'autosave', 'build', 'check', 'collect', 'compile', 'compute', 'convert', 'copy', 'create',
  'delete', 'draft', 'extract', 'fetch', 'find', 'format', 'generate', 'get',
  'highlight', 'is', 'lint', 'list', 'load', 'notify', 'paginate',
  'parse', 'prune', 'publish', 'read', 'reduce', 'remove', 'render',
  'refresh', 'require', 'revalidate', 'run', 'save', 'set', 'slugify', 'unpublish', 'update', 'use',
  'validate', 'write',
];

export const exemptFileNames = new Set([
  'page.tsx', 'layout.tsx', 'route.ts', 'route.tsx', 'not-found.tsx',
  'error.tsx', 'global-error.tsx',
  'robots.ts', 'sitemap.ts', 'middleware.ts', 'global_styles.css',
  'next-env.d.ts', 'next.config.js', 'postcss.config.js',
  'tailwind.config.js', 'eslint.config.mjs', 'vitest.config.mts',
]);

export const exemptFunctionNames = new Set([
  'GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'middleware', 'robots', 'sitemap',
  'generateStaticParams', 'generateMetadata',
]);

export const componentFileNames = new Set([
  'page.tsx', 'layout.tsx', 'error.tsx', 'global-error.tsx', 'not-found.tsx',
]);

export function checkStartsWithVerb(name) {
  return verbs.some(
    (verb) =>
      name === verb ||
      (name.startsWith(verb) &&
        name.length > verb.length &&
        name[verb.length] === name[verb.length].toUpperCase())
  );
}

export function checkIsComponentFile(filename) {
  const normalized = String(filename).replaceAll('\\', '/');
  if (componentFileNames.has(path.basename(normalized))) {
    return true;
  }
  if (normalized.includes('/app/components/')) {
    return true;
  }
  if (normalized.startsWith('app/components/')) {
    return true;
  }
  return normalized.includes('/external/') && normalized.endsWith('.tsx');
}

export function collectExportedNames(programNode) {
  const exportedNames = new Set();
  for (const statement of programNode.body) {
    if (statement.type === 'ExportNamedDeclaration') {
      if (statement.declaration?.id?.name) {
        exportedNames.add(statement.declaration.id.name);
      }
      for (const declaration of statement.declaration?.declarations ?? []) {
        if (declaration.id.type === 'Identifier') {
          exportedNames.add(declaration.id.name);
        }
      }
      for (const specifier of statement.specifiers ?? []) {
        exportedNames.add(specifier.local.name);
      }
    }
    if (statement.type === 'ExportDefaultDeclaration') {
      if (statement.declaration?.id?.name) {
        exportedNames.add(statement.declaration.id.name);
      }
      if (statement.declaration?.type === 'Identifier') {
        exportedNames.add(statement.declaration.name);
      }
    }
  }
  return exportedNames;
}

export function checkIsComponentName(name, filename, exportedNames) {
  if (!/^[A-Z]/.test(name)) {
    return false;
  }
  if (!checkIsComponentFile(filename)) {
    return false;
  }
  return exportedNames.has(name);
}

export function checkIsHookCallbackValue(node) {
  if (!node || node.type !== 'CallExpression') {
    return false;
  }
  const callee = node.callee;
  const calleeName =
    callee.type === 'Identifier'
      ? callee.name
      : callee.type === 'MemberExpression' &&
          callee.property.type === 'Identifier'
        ? callee.property.name
        : null;
  return (
    calleeName === 'useCallback' ||
    calleeName === 'useMemo' ||
    calleeName === 'useDebounce'
  );
}

export function checkIsFunctionValue(node) {
  if (!node) {
    return false;
  }
  if (
    node.type === 'ArrowFunctionExpression' ||
    node.type === 'FunctionExpression'
  ) {
    return true;
  }
  return checkIsHookCallbackValue(node);
}

export function checkIsTestFile(filename) {
  const normalized = String(filename).replaceAll('\\', '/');
  return normalized.includes('/tests/') || normalized.startsWith('tests/');
}

export const noCommentsRule = {
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          context.report({
            loc: comment.loc,
            message: 'Comments are not allowed. Make the code obvious instead.',
          });
        }
      },
    };
  },
};

export const snakeCaseFileNameRule = {
  create(context) {
    return {
      Program(node) {
        const fileName = path.basename(context.filename);
        if (exemptFileNames.has(fileName)) {
          return;
        }
        const stem = fileName.replace(/\.[^.]+$/, '').replace(/\.d$/, '');
        if (!/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(stem)) {
          context.report({
            node,
            message: `File name ${fileName} must be snake_case with a domain prefix.`,
          });
        }
      },
    };
  },
};

export function checkVerbFirstName(context, node, name, exportedNames) {
  if (!name || exemptFunctionNames.has(name)) {
    return;
  }
  if (checkIsComponentName(name, context.filename, exportedNames)) {
    return;
  }
  if (!checkStartsWithVerb(name)) {
    context.report({
      node,
      message: `Function ${name} must start with a verb.`,
    });
  }
}

export const verbFirstFunctionRule = {
  create(context) {
    let exportedNames = new Set();
    return {
      Program(node) {
        exportedNames = collectExportedNames(node);
      },
      FunctionDeclaration(node) {
        checkVerbFirstName(context, node, node.id?.name, exportedNames);
      },
      VariableDeclarator(node) {
        if (node.id.type === 'Identifier' && checkIsFunctionValue(node.init)) {
          checkVerbFirstName(context, node, node.id.name, exportedNames);
        }
      },
    };
  },
};

export function checkExportedFunction(context, node, name, exportedNames) {
  if (!name || exemptFunctionNames.has(name)) {
    return;
  }
  if (checkIsTestFile(context.filename)) {
    return;
  }
  if (exportedNames.has(name)) {
    return;
  }
  context.report({
    node,
    message: `Function ${name} must be exported or inlined.`,
  });
}

export const noUnexportedFunctionsRule = {
  create(context) {
    let exportedNames = new Set();
    return {
      Program(node) {
        exportedNames = collectExportedNames(node);
      },
      FunctionDeclaration(node) {
        checkExportedFunction(context, node, node.id?.name, exportedNames);
      },
      VariableDeclarator(node) {
        if (
          node.id.type === 'Identifier' &&
          checkIsFunctionValue(node.init) &&
          !checkIsHookCallbackValue(node.init)
        ) {
          checkExportedFunction(context, node, node.id.name, exportedNames);
        }
      },
    };
  },
};

export const bannedNameWords = [
  'resolve', 'process', 'handle', 'helper', 'util', 'data', 'info', 'item',
  'obj', 'record', 'entity', 'candidate', 'target', 'source', 'result',
  'temp', 'remaining',
];

export function checkBannedNameWord(name) {
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(' ');
  return bannedNameWords.find((word) => words.includes(word));
}

export function checkBannedFunctionName(context, node, name, exportedNames) {
  if (!name || exemptFunctionNames.has(name)) {
    return;
  }
  if (checkIsComponentName(name, context.filename, exportedNames)) {
    return;
  }
  const word = checkBannedNameWord(name);
  if (word) {
    context.report({
      node,
      message: `Function ${name} must not contain the banned word ${word}. Name exactly what it does.`,
    });
  }
}

export const noBannedNameWordsRule = {
  create(context) {
    let exportedNames = new Set();
    return {
      Program(node) {
        exportedNames = collectExportedNames(node);
      },
      FunctionDeclaration(node) {
        checkBannedFunctionName(context, node, node.id?.name, exportedNames);
      },
      VariableDeclarator(node) {
        if (node.id.type === 'Identifier' && checkIsFunctionValue(node.init)) {
          checkBannedFunctionName(context, node, node.id.name, exportedNames);
        }
      },
    };
  },
};
