'use strict';

(function attachJarvisSafeMath(root) {
  const MAX_LENGTH = 256;
  const MAX_TOKENS = 128;
  const MAX_DEPTH = 24;
  const MAX_MAGNITUDE = 1e100;

  function fail(message) {
    throw new Error(message);
  }

  function checked(value) {
    if (!Number.isFinite(value) || Math.abs(value) > MAX_MAGNITUDE) {
      fail('That expression is outside the supported numeric range.');
    }
    return value;
  }

  function tokenize(source) {
    if (typeof source !== 'string' || !source.trim()) {
      fail('Enter an arithmetic expression first.');
    }
    const input = source.trim();
    if (input.length > MAX_LENGTH) {
      fail('Keep the expression under 256 characters.');
    }

    const tokens = [];
    let index = 0;
    while (index < input.length) {
      if (/\s/.test(input[index])) {
        index += 1;
        continue;
      }

      const rest = input.slice(index);
      const numeric = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(rest);
      if (numeric) {
        const value = Number(numeric[0]);
        if (!Number.isFinite(value)) fail('A number is outside the supported range.');
        tokens.push({ type: 'number', value });
        index += numeric[0].length;
      } else {
        const identifier = /^[A-Za-z]+/.exec(rest);
        if (identifier) {
          tokens.push({ type: 'identifier', value: identifier[0].toLowerCase() });
          index += identifier[0].length;
        } else if ('+-*/%^()'.includes(input[index])) {
          tokens.push({ type: 'operator', value: input[index] });
          index += 1;
        } else {
          fail('Only numbers, +, -, *, /, %, ^, parentheses, pi and e are allowed.');
        }
      }

      if (tokens.length > MAX_TOKENS) fail('The expression contains too many parts.');
    }
    return tokens;
  }

  function evaluate(source) {
    const tokens = tokenize(source);
    let cursor = 0;
    let depth = 0;

    function peek(value) {
      return tokens[cursor]?.value === value;
    }

    function consume(value) {
      if (!peek(value)) fail('Expected "' + value + '" in the expression.');
      cursor += 1;
    }

    function parsePrimary() {
      const token = tokens[cursor];
      if (!token) fail('The expression ends unexpectedly.');

      if (token.type === 'number') {
        cursor += 1;
        return token.value;
      }

      if (token.type === 'identifier') {
        cursor += 1;
        if (token.value === 'pi') return Math.PI;
        if (token.value === 'e') return Math.E;
        fail('Only the constants pi and e are supported.');
      }

      if (peek('(')) {
        depth += 1;
        if (depth > MAX_DEPTH) fail('Parentheses are nested too deeply.');
        consume('(');
        const value = parseExpression();
        consume(')');
        depth -= 1;
        return value;
      }

      fail('Expected a number or an opening parenthesis.');
    }

    function parsePower() {
      const base = parsePrimary();
      if (!peek('^')) return base;
      consume('^');
      return checked(Math.pow(base, parseUnary()));
    }

    function parseUnary() {
      if (peek('+')) {
        consume('+');
        return parseUnary();
      }
      if (peek('-')) {
        consume('-');
        return checked(-parseUnary());
      }
      return parsePower();
    }

    function parseTerm() {
      let value = parseUnary();
      while (peek('*') || peek('/') || peek('%')) {
        const operator = tokens[cursor++].value;
        const right = parseUnary();
        if ((operator === '/' || operator === '%') && right === 0) {
          fail('Division by zero is not allowed.');
        }
        if (operator === '*') value = checked(value * right);
        else if (operator === '/') value = checked(value / right);
        else value = checked(value % right);
      }
      return value;
    }

    function parseExpression() {
      let value = parseTerm();
      while (peek('+') || peek('-')) {
        const operator = tokens[cursor++].value;
        const right = parseTerm();
        value = checked(operator === '+' ? value + right : value - right);
      }
      return value;
    }

    const result = parseExpression();
    if (cursor !== tokens.length) {
      fail('Unexpected extra input. This calculator accepts arithmetic only.');
    }
    return checked(result);
  }

  const api = Object.freeze({ evaluate });
  if (root) root.JarvisSafeMath = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
