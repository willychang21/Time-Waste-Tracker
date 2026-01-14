/**
 * Domain Utilities - Domain extraction, validation and normalization
 * Feature: time-waste-tracker-v2
 */

/**
 * Extract domain from URL or domain string
 * Supports full URL (https://www.youtube.com/watch?v=xxx) and bare domain (youtube.com)
 * @param {string} input - URL or domain string
 * @returns {string|null} Normalized domain, null if invalid
 */
function extractDomain(input) {
  if (!input || typeof input !== 'string') {
    return null;
  }

  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return null;
  }

  let hostname;

  try {
    // Try parsing as full URL
    if (trimmed.includes('://')) {
      const url = new URL(trimmed);
      hostname = url.hostname;
    } else if (trimmed.startsWith('//')) {
      // Handle protocol-relative URL
      const url = new URL('https:' + trimmed);
      hostname = url.hostname;
    } else {
      // Try appending protocol
      // Check for path or query params first
      const withProtocol = 'https://' + trimmed;
      try {
        const url = new URL(withProtocol);
        hostname = url.hostname;
      } catch {
        // If failed, use input as hostname directly
        hostname = trimmed.split('/')[0].split('?')[0].split('#')[0];
      }
    }
  } catch {
    // URL parse failed, try direct handling
    hostname = trimmed.split('/')[0].split('?')[0].split('#')[0];
  }

  if (!hostname) {
    return null;
  }

  // Normalize Domain
  return normalizeDomain(hostname);
}

/**
 * Normalize Domain (remove www. prefix, lowercase)
 * @param {string} domain - Domain string
 * @returns {string} Normalized domain
 */
function normalizeDomain(domain) {
  if (!domain || typeof domain !== 'string') {
    return '';
  }

  let normalized = domain.trim().toLowerCase();

  // Remove www. prefix
  if (normalized.startsWith('www.')) {
    normalized = normalized.substring(4);
  }

  return normalized;
}

/**
 * Validate domain format
 * Accepts: youtube.com, www.youtube.com, sub.domain.com, various TLDs
 * Rejects: empty string, whitespace, invalid format
 * @param {string} domain - Domain string
 * @returns {boolean} Whether is valid domain
 */
function validateDomain(domain) {
  if (!domain || typeof domain !== 'string') {
    return false;
  }

  const trimmed = domain.trim();
  if (trimmed.length === 0) {
    return false;
  }

  // Try extracting domain first (handle full URL case)
  let domainToValidate = trimmed;
  
  // If contains protocol, extract hostname first
  if (trimmed.includes('://') || trimmed.startsWith('//')) {
    try {
      const url = new URL(trimmed.startsWith('//') ? 'https:' + trimmed : trimmed);
      domainToValidate = url.hostname;
    } catch {
      // Parse failed, continue with original input
    }
  } else if (trimmed.includes('/') || trimmed.includes('?') || trimmed.includes('#')) {
    // Contains path or query params, extract hostname part
    domainToValidate = trimmed.split('/')[0].split('?')[0].split('#')[0];
  }

  // Normalize and validate
  const normalized = normalizeDomain(domainToValidate);
  
  if (normalized.length === 0) {
    return false;
  }

  // Domain regex validation
  // Allow: letters, numbers, hyphens (not at start or end), dots (subdomain separator)
  // TLD at least 2 letters
  const domainRegex = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/;
  
  return domainRegex.test(normalized);
}

/**
 * Get Favicon URL for domain
 * Uses Google Favicon service
 * @param {string} domain - Domain string
 * @returns {string} Favicon URL
 */
function getFaviconUrl(domain) {
  if (!domain || typeof domain !== 'string') {
    return '';
  }

  const normalized = normalizeDomain(domain);
  if (!normalized) {
    return '';
  }

  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(normalized)}&sz=32`;
}

/**
 * Extract main domain from subdomain
 * e.g., search.bilibili.com → bilibili.com
 *       www.youtube.com → youtube.com
 *       bilibili.com → bilibili.com
 * @param {string} domain - Domain string
 * @returns {string} Main domain
 */
function getMainDomain(domain) {
  if (!domain || typeof domain !== 'string') {
    return '';
  }

  const normalized = normalizeDomain(domain);
  if (!normalized) {
    return '';
  }

  const parts = normalized.split('.');
  
  // Handle special TLDs like .co.uk, .com.tw, etc.
  const specialTlds = ['co.uk', 'com.tw', 'com.cn', 'co.jp', 'com.au', 'co.kr', 'com.br', 'com.hk'];
  
  for (const tld of specialTlds) {
    if (normalized.endsWith('.' + tld)) {
      const tldParts = tld.split('.').length;
      if (parts.length > tldParts + 1) {
        return parts.slice(-tldParts - 1).join('.');
      }
      return normalized;
    }
  }
  
  // Standard case: take last 2 parts (domain.tld)
  if (parts.length > 2) {
    return parts.slice(-2).join('.');
  }
  
  return normalized;
}

/**
 * Group domains by their main domain
 * @param {Object} domainTimes - { domain: seconds }
 * @returns {Object[]} Array of grouped domains
 * Example output:
 * [{
 *   mainDomain: 'bilibili.com',
 *   totalSeconds: 9000,
 *   subdomains: [
 *     { domain: 'bilibili.com', seconds: 6300 },
 *     { domain: 'search.bilibili.com', seconds: 1800 },
 *     { domain: 't.bilibili.com', seconds: 900 }
 *   ]
 * }]
 */
function groupDomainsByMain(domainTimes) {
  const groups = {};
  
  for (const [domain, seconds] of Object.entries(domainTimes)) {
    const mainDomain = getMainDomain(domain);
    
    if (!groups[mainDomain]) {
      groups[mainDomain] = {
        mainDomain,
        totalSeconds: 0,
        subdomains: []
      };
    }
    
    groups[mainDomain].totalSeconds += seconds;
    groups[mainDomain].subdomains.push({ domain, seconds });
  }
  
  // Sort subdomains by time (descending)
  for (const group of Object.values(groups)) {
    group.subdomains.sort((a, b) => b.seconds - a.seconds);
  }
  
  // Convert to array and sort by total time (descending)
  return Object.values(groups).sort((a, b) => b.totalSeconds - a.totalSeconds);
}

// Export for other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    extractDomain,
    normalizeDomain,
    validateDomain,
    getFaviconUrl,
    getMainDomain,
    groupDomainsByMain
  };
}
