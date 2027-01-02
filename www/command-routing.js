'use strict';

(function attachJarvisCommandRouting(root) {
  function stripWakePhrase(value) {
    return String(value || '')
      .trim()
      .replace(/^(?:hey|ok)?\s*jarvis[\s,:-]*/i, '')
      .trim()
      .replace(/[.!?]+$/, '')
      .trim();
  }

  function extractYouTubeQuery(input) {
    const value = stripWakePhrase(input);
    if (!value) return '';

    const patterns = [
      /^(?:please\s+)?(?:open|launch|start|go\s+to)\s+(?:the\s+)?youtube(?:\s+app)?[.!?]*$/i,
      /^youtube(?:\s+app)?[.!?]*$/i
    ];
    if (patterns.some(pattern => pattern.test(value))) return '';

    const queryPatterns = [
      /^(?:please\s+)?(?:search|find|look\s+up)\s+(?:on\s+)?youtube\s+(?:for\s+)?(.+)$/i,
      /^(?:please\s+)?(?:open|launch|go\s+to)\s+youtube(?:\s+app)?(?:\s+and)?\s+(?:search|find|look\s+up)\s+(?:for\s+)?(.+)$/i,
      /^youtube(?:\s+app)?(?:\s+and)?\s+(?:search|find|look\s+up)\s+(?:for\s+)?(.+)$/i,
      /^(?:play|watch)\s+(.+?)\s+on\s+youtube$/i,
      /^youtube\s+(?:for\s+)?(.+)$/i
    ];
    for (const pattern of queryPatterns) {
      const match = value.match(pattern);
      if (match) return match[match.length - 1].trim();
    }

    return value
      .replace(/^(?:please\s+)?(?:open|launch|start|go\s+to|play|watch|search|find)\s+/i, '')
      .replace(/\b(?:the\s+)?youtube(?:\s+app)?\b/ig, '')
      .replace(/\b(?:and\s+)?(?:search|find|look\s+up)\s+(?:for\s+)?/ig, '')
      .replace(/^\s*(?:and|for)\s+/i, '')
      .trim();
  }

  function extractChromeQuery(input) {
    const value = stripWakePhrase(input);
    if (!value) return '';

    const noQueryPatterns = [
      /^(?:please\s+)?(?:open|launch|start|go\s+to)\s+(?:(?:google\s+)?chrome|google\s+browser|browser)[.!?]*$/i,
      /^(?:google\s+)?chrome[.!?]*$/i,
      /^google[.!?]*$/i,
      /^browser[.!?]*$/i
    ];
    if (noQueryPatterns.some(pattern => pattern.test(value))) return '';

    const queryPatterns = [
      /^(?:please\s+)?(?:search|find|look\s+up)\s+(?:(?:on|in)\s+)?(?:google\s+)?chrome\s+(?:for\s+)?(.+)$/i,
      /^(?:please\s+)?(?:open|launch|go\s+to)\s+(?:(?:google\s+)?chrome|browser)(?:\s+and)?\s+(?:search|find)\s+(?:for\s+)?(.+)$/i,
      /^(?:search|find)\s+(?:google|the\s+web)\s+(?:for\s+)?(.+)$/i,
      /^(?:browse|search)\s+(.+)$/i,
      /^(.+?)\s+(?:in|using)\s+(?:(?:google\s+)?chrome|the\s+browser)$/i
    ];
    for (const pattern of queryPatterns) {
      const match = value.match(pattern);
      if (match) return match[match.length - 1].trim();
    }

    return value
      .replace(/^(?:please\s+)?(?:open|launch|start|go\s+to|browse|search|find)\s+/i, '')
      .replace(/\b(?:google\s+)?chrome\b/ig, '')
      .replace(/\bgoogle\b/ig, '')
      .replace(/\bbrowser\b/ig, '')
      .replace(/\b(?:and\s+)?(?:search|find|look\s+up)\s+(?:for\s+)?/ig, '')
      .replace(/^\s*(?:and|for)\s+/i, '')
      .trim();
  }


  function extractSpotifyQuery(input) {
    const value = stripWakePhrase(input);
    if (!value) return '';

    const appOnlyPatterns = [
      /^(?:please\s+)?(?:open|launch|start|go\s+to|play)\s+(?:the\s+)?spotify(?:\s+app)?[.!?]*$/i,
      /^(?:please\s+)?(?:open|launch|start|go\s+to|play)\s+(?:the\s+)?music(?:\s+app)?[.!?]*$/i,
      /^spotify(?:\s+app)?[.!?]*$/i
    ];
    if (appOnlyPatterns.some(pattern => pattern.test(value))) return '';

    const queryPatterns = [
      /^(?:please\s+)?(?:search|find|look\s+up)\s+spotify\s+(?:for\s+)?(.+)$/i,
      /^(?:please\s+)?(?:open|launch|go\s+to)\s+spotify(?:\s+app)?(?:\s+and)?\s+(?:search|find|look\s+up)\s+(?:for\s+)?(.+)$/i,
      /^(?:play|listen\s+to|stream)\s+(.+?)\s+on\s+spotify$/i,
      /^spotify\s+(?:for\s+)?(.+)$/i
    ];
    for (const pattern of queryPatterns) {
      const match = value.match(pattern);
      if (match) return match[match.length - 1].trim();
    }

    return value
      .replace(/^(?:please\s+)?(?:search|find|play|listen\s+to|stream)\s+/i, '')
      .replace(/\bspotify\b/ig, '')
      .replace(/\b(?:and\s+)?(?:search|find|look\s+up)\s+(?:for\s+)?/ig, '')
      .replace(/^\s*(?:and|for)\s+/i, '')
      .trim();
  }

  const api = Object.freeze({ stripWakePhrase, extractYouTubeQuery, extractChromeQuery, extractSpotifyQuery });
  if (root) root.JarvisCommandRouting = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
