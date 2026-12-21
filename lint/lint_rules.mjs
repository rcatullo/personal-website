import path from 'node:path';

export const verbs = [
  'add', 'autosave', 'build', 'check', 'compile', 'compute', 'convert', 'copy', 'create',
  'delete', 'draft', 'extract', 'fetch', 'find', 'format', 'generate', 'get',
  'handle', 'highlight', 'is', 'lint', 'list', 'load', 'notify', 'paginate',
  'parse', 'prune', 'publish', 'read', 'reduce', 'remove', 'render',
  'refresh', 'require', 'revalidate', 'save', 'set', 'slugify', 'unpublish', 'update', 'use',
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

export function checkStartsWithVerb(name) {
  return verbs.some(
    (verb) =>
      name === verb ||
      (name.startsWith(verb) &&
        name.length > verb.length &&
        name[verb.length] === name[verb.length].toUpperCase())
  );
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

export const verbFirstFunctionRule = {
  create(context) {
    function checkName(node, name) {
      if (!name || exemptFunctionNames.has(name)) {
        return;
      }
      if (/^[A-Z]/.test(name)) {
        return;
      }
      if (!checkStartsWithVerb(name)) {
        context.report({
          node,
          message: `Function ${name} must start with a verb.`,
        });
      }
    }
    return {
      FunctionDeclaration(node) {
        checkName(node, node.id?.name);
      },
      VariableDeclarator(node) {
        if (
          node.id.type === 'Identifier' &&
          node.init &&
          (node.init.type === 'ArrowFunctionExpression' ||
            node.init.type === 'FunctionExpression')
        ) {
          checkName(node, node.id.name);
        }
      },
    };
  },
};

export const noUnexportedFunctionsRule = {
  create(context) {
    return {
      Program(node) {
        for (const statement of node.body) {
          if (
            statement.type === 'FunctionDeclaration' &&
            statement.id &&
            !/^[A-Z]/.test(statement.id.name)
          ) {
            context.report({
              node: statement,
              message: `Function ${statement.id.name} must be exported or inlined.`,
            });
          }
          if (statement.type === 'VariableDeclaration') {
            for (const declaration of statement.declarations) {
              if (
                declaration.id.type === 'Identifier' &&
                !/^[A-Z]/.test(declaration.id.name) &&
                declaration.init &&
                (declaration.init.type === 'ArrowFunctionExpression' ||
                  declaration.init.type === 'FunctionExpression')
              ) {
                context.report({
                  node: declaration,
                  message: `Function ${declaration.id.name} must be exported or inlined.`,
                });
              }
            }
          }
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

export const noBannedNameWordsRule = {
  create(context) {
    function checkName(node, name) {
      if (!name || /^[A-Z]/.test(name)) {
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
    return {
      FunctionDeclaration(node) {
        checkName(node, node.id?.name);
      },
      VariableDeclarator(node) {
        if (
          node.id.type === 'Identifier' &&
          node.init &&
          (node.init.type === 'ArrowFunctionExpression' ||
            node.init.type === 'FunctionExpression')
        ) {
          checkName(node, node.id.name);
        }
      },
    };
  },
};
