/**
 * Property-Based Tests for Domain Utilities
 * Feature: time-waste-tracker-v2
 * Uses fast-check for property-based testing
 */

const fc = require('fast-check');
const {
  extractDomain,
  normalizeDomain,
  validateDomain,
  getFaviconUrl
} = require('./domainUtils');

// ============ Arbitraries ============

// 有效的 TLD 列表
const validTLDs = ['com', 'org', 'net', 'io', 'co', 'edu', 'gov', 'info', 'biz', 'xyz', 'app', 'dev', 'tech'];

// 生成有效的網域標籤（不含點）
const domainLabelArb = fc.stringOf(
  fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'),
  { minLength: 1, maxLength: 10 }
).filter(s => s.length > 0 && /^[a-z0-9]/.test(s) && /[a-z0-9]$/.test(s));

// 生成有效的基本網域 (如 example.com)
const validBaseDomainArb = fc.tuple(
  domainLabelArb,
  fc.constantFrom(...validTLDs)
).map(([name, tld]) => `${name}.${tld}`);

// 生成帶有 www 前綴的網域
const wwwDomainArb = validBaseDomainArb.map(domain => `www.${domain}`);

// 生成帶有子網域的網域
const subdomainArb = fc.tuple(
  domainLabelArb,
  validBaseDomainArb
).map(([sub, domain]) => `${sub}.${domain}`);

// 生成各種格式的有效網域
const anyValidDomainArb = fc.oneof(
  validBaseDomainArb,
  wwwDomainArb,
  subdomainArb
);

// 生成完整 URL
const fullUrlArb = fc.tuple(
  fc.constantFrom('http://', 'https://'),
  fc.boolean(), // 是否有 www
  validBaseDomainArb,
  fc.option(fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789-_'), { minLength: 1, maxLength: 20 }), { nil: undefined }),
  fc.option(fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789=&'), { minLength: 1, maxLength: 30 }), { nil: undefined })
).map(([protocol, hasWww, domain, path, query]) => {
  let url = protocol;
  if (hasWww) url += 'www.';
  url += domain;
  if (path) url += '/' + path;
  if (query) url += '?' + query;
  return url;
});

// 生成無效的網域字串
const invalidDomainArb = fc.oneof(
  fc.constant(''),
  fc.constant('   '),
  fc.constant('invalid'),
  fc.constant('.com'),
  fc.constant('test.'),
  fc.constant('-test.com'),
  fc.constant('test-.com'),
  fc.constant('..com'),
  fc.constant('test..com'),
  fc.stringOf(fc.constantFrom(' ', '\t', '\n'), { minLength: 1, maxLength: 5 })
);

// ============ Property 1: Domain Extraction and Normalization ============

describe('Feature: time-waste-tracker-v2, Property 1: Domain Extraction and Normalization', () => {
  /**
   * Property 1: Domain Extraction and Normalization
   * For any valid URL or domain string input, the extraction function should produce
   * a valid hostname, and normalizing the same domain in different formats
   * (with/without protocol, www, path) should produce identical results.
   * Validates: Requirements 1.5, 4.1, 4.2, 4.3, 4.4
   */

  test('extractDomain produces consistent results for same domain in different URL formats', () => {
    fc.assert(
      fc.property(validBaseDomainArb, (baseDomain) => {
        // 測試各種格式應該產生相同的正規化網域
        const formats = [
          baseDomain,
          `www.${baseDomain}`,
          `http://${baseDomain}`,
          `https://${baseDomain}`,
          `http://www.${baseDomain}`,
          `https://www.${baseDomain}`,
          `https://${baseDomain}/path`,
          `https://${baseDomain}?query=1`,
          `https://www.${baseDomain}/path?query=1`
        ];

        const results = formats.map(f => extractDomain(f));
        
        // 所有結果應該相同
        const expected = baseDomain.toLowerCase();
        for (const result of results) {
          expect(result).toBe(expected);
        }
      }),
      { numRuns: 100 }
    );
  });

  test('extractDomain removes www prefix consistently', () => {
    fc.assert(
      fc.property(validBaseDomainArb, (baseDomain) => {
        const withWww = `www.${baseDomain}`;
        const withoutWww = baseDomain;

        const resultWithWww = extractDomain(withWww);
        const resultWithoutWww = extractDomain(withoutWww);

        expect(resultWithWww).toBe(resultWithoutWww);
        expect(resultWithWww).toBe(baseDomain.toLowerCase());
      }),
      { numRuns: 100 }
    );
  });

  test('extractDomain handles full URLs correctly', () => {
    fc.assert(
      fc.property(fullUrlArb, validBaseDomainArb, (url, expectedBase) => {
        // 從 URL 中提取網域
        const result = extractDomain(url);
        
        // 結果應該是有效的網域（非 null）
        expect(result).not.toBeNull();
        
        // 結果應該是小寫
        expect(result).toBe(result.toLowerCase());
        
        // 結果不應該包含 protocol、path 或 query
        expect(result).not.toContain('://');
        expect(result).not.toContain('/');
        expect(result).not.toContain('?');
      }),
      { numRuns: 100 }
    );
  });

  test('normalizeDomain converts to lowercase', () => {
    fc.assert(
      fc.property(validBaseDomainArb, (domain) => {
        const upperCase = domain.toUpperCase();
        const mixedCase = domain.split('').map((c, i) => i % 2 === 0 ? c.toUpperCase() : c.toLowerCase()).join('');

        const resultUpper = normalizeDomain(upperCase);
        const resultMixed = normalizeDomain(mixedCase);
        const resultLower = normalizeDomain(domain);

        expect(resultUpper).toBe(resultLower);
        expect(resultMixed).toBe(resultLower);
      }),
      { numRuns: 100 }
    );
  });

  test('normalizeDomain is idempotent', () => {
    fc.assert(
      fc.property(anyValidDomainArb, (domain) => {
        const once = normalizeDomain(domain);
        const twice = normalizeDomain(once);
        
        expect(twice).toBe(once);
      }),
      { numRuns: 100 }
    );
  });
});

// ============ Property 5: Favicon URL Generation ============

describe('Feature: time-waste-tracker-v2, Property 5: Favicon URL Generation', () => {
  /**
   * Property 5: Favicon URL Generation
   * For any valid domain, the generated favicon URL should follow the
   * Google Favicon service format and contain the domain parameter.
   * Validates: Requirements 3.2
   */

  test('getFaviconUrl generates correct Google Favicon service URL format', () => {
    fc.assert(
      fc.property(anyValidDomainArb, (domain) => {
        const faviconUrl = getFaviconUrl(domain);
        
        // 應該以 Google Favicon 服務 URL 開頭
        expect(faviconUrl).toMatch(/^https:\/\/www\.google\.com\/s2\/favicons\?/);
        
        // 應該包含 domain 參數
        expect(faviconUrl).toContain('domain=');
        
        // 應該包含 sz=32 參數
        expect(faviconUrl).toContain('sz=32');
        
        // 應該包含正規化後的網域
        const normalized = normalizeDomain(domain);
        expect(faviconUrl).toContain(encodeURIComponent(normalized));
      }),
      { numRuns: 100 }
    );
  });

  test('getFaviconUrl produces consistent results for same domain in different formats', () => {
    fc.assert(
      fc.property(validBaseDomainArb, (baseDomain) => {
        const formats = [
          baseDomain,
          `www.${baseDomain}`,
          baseDomain.toUpperCase(),
          `WWW.${baseDomain.toUpperCase()}`
        ];

        const results = formats.map(f => getFaviconUrl(f));
        
        // 所有結果應該相同
        const expected = results[0];
        for (const result of results) {
          expect(result).toBe(expected);
        }
      }),
      { numRuns: 100 }
    );
  });

  test('getFaviconUrl returns empty string for invalid input', () => {
    expect(getFaviconUrl('')).toBe('');
    expect(getFaviconUrl(null)).toBe('');
    expect(getFaviconUrl(undefined)).toBe('');
    expect(getFaviconUrl('   ')).toBe('');
  });
});

// ============ Property 10: Domain Validation Acceptance ============

describe('Feature: time-waste-tracker-v2, Property 10: Domain Validation Acceptance', () => {
  /**
   * Property 10: Domain Validation Acceptance
   * For any input that is a valid URL or domain format (including www prefix,
   * subdomains, various TLDs), the validation should accept it. For any empty,
   * whitespace-only, or malformed input, validation should reject it.
   * Validates: Requirements 4.2, 4.3, 4.5
   */

  test('validateDomain accepts valid domain formats', () => {
    fc.assert(
      fc.property(anyValidDomainArb, (domain) => {
        expect(validateDomain(domain)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  test('validateDomain accepts valid URLs', () => {
    fc.assert(
      fc.property(fullUrlArb, (url) => {
        expect(validateDomain(url)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  test('validateDomain rejects invalid inputs', () => {
    fc.assert(
      fc.property(invalidDomainArb, (invalidDomain) => {
        expect(validateDomain(invalidDomain)).toBe(false);
      }),
      { numRuns: 100 }
    );
  });

  test('validateDomain accepts domains with www prefix', () => {
    fc.assert(
      fc.property(wwwDomainArb, (domain) => {
        expect(validateDomain(domain)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  test('validateDomain accepts subdomains', () => {
    fc.assert(
      fc.property(subdomainArb, (domain) => {
        expect(validateDomain(domain)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  test('validateDomain rejects null and undefined', () => {
    expect(validateDomain(null)).toBe(false);
    expect(validateDomain(undefined)).toBe(false);
  });

  test('validateDomain rejects non-string inputs', () => {
    expect(validateDomain(123)).toBe(false);
    expect(validateDomain({})).toBe(false);
    expect(validateDomain([])).toBe(false);
  });
});
