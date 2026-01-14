import React, { useState, useMemo } from 'react';
import { formatTime } from '../utils/chartConfig';

/**
 * 提取主網域
 */
function getMainDomain(domain) {
  if (!domain || typeof domain !== 'string') return '';
  
  let normalized = domain.trim().toLowerCase();
  if (normalized.startsWith('www.')) {
    normalized = normalized.substring(4);
  }
  
  const parts = normalized.split('.');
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
  
  if (parts.length > 2) {
    return parts.slice(-2).join('.');
  }
  
  return normalized;
}

/**
 * 群組網域
 */
function groupDomains(domains) {
  const groups = {};
  
  for (const { domain, seconds } of domains) {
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
  
  // Sort subdomains
  for (const group of Object.values(groups)) {
    group.subdomains.sort((a, b) => b.seconds - a.seconds);
  }
  
  return Object.values(groups).sort((a, b) => b.totalSeconds - a.totalSeconds);
}

/**
 * DomainAccordion - 顯示網域群組，可展開看子網域
 */
function DomainAccordion({ domains, maxItems = 8 }) {
  const [expandedDomains, setExpandedDomains] = useState({});
  
  const groupedDomains = useMemo(() => {
    return groupDomains(domains).slice(0, maxItems);
  }, [domains, maxItems]);

  const toggleExpand = (mainDomain) => {
    setExpandedDomains(prev => ({
      ...prev,
      [mainDomain]: !prev[mainDomain]
    }));
  };

  if (groupedDomains.length === 0) {
    return null;
  }

  return (
    <div style={{ padding: '8px 0' }}>
      {groupedDomains.map((group) => {
        const hasSubdomains = group.subdomains.length > 1;
        const isExpanded = expandedDomains[group.mainDomain];
        
        return (
          <div key={group.mainDomain}>
            {/* Main domain row */}
            <div 
              onClick={() => hasSubdomains && toggleExpand(group.mainDomain)}
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '10px', 
                padding: '8px 16px',
                cursor: hasSubdomains ? 'pointer' : 'default',
                backgroundColor: isExpanded ? 'rgba(0,0,0,0.02)' : 'transparent',
                borderRadius: '6px',
                transition: 'background-color 150ms'
              }}
            >
              {/* Expand icon */}
              {hasSubdomains && (
                <span style={{ 
                  fontSize: '10px', 
                  color: 'var(--text-tertiary)',
                  transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                  transition: 'transform 150ms',
                  width: '12px'
                }}>
                  ▶
                </span>
              )}
              {!hasSubdomains && <span style={{ width: '12px' }} />}
              
              {/* Favicon */}
              <img 
                src={`https://www.google.com/s2/favicons?domain=${group.mainDomain}&sz=32`} 
                style={{ width: '16px', height: '16px', borderRadius: '3px' }}
                alt=""
                onError={(e) => { e.target.style.display = 'none'; }}
              />
              
              {/* Domain name */}
              <span className="type-footnote" style={{ 
                flex: 1, 
                color: 'var(--text-primary)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontWeight: hasSubdomains ? 500 : 400
              }}>
                {group.mainDomain}
              </span>
              
              {/* Subdomain count badge */}
              {hasSubdomains && (
                <span className="type-caption" style={{ 
                  color: 'var(--text-tertiary)',
                  backgroundColor: 'var(--bg-tertiary)',
                  padding: '2px 6px',
                  borderRadius: '10px',
                  fontSize: '10px'
                }}>
                  {group.subdomains.length}
                </span>
              )}
              
              {/* Time */}
              <span className="type-caption" style={{ 
                color: 'var(--text-secondary)',
                fontWeight: 500 
              }}>
                {formatTime(group.totalSeconds)}
              </span>
            </div>
            
            {/* Subdomains (expanded view) */}
            {hasSubdomains && isExpanded && (
              <div style={{ 
                marginLeft: '22px',
                borderLeft: '2px solid var(--bg-tertiary)',
                marginTop: '2px',
                marginBottom: '8px'
              }}>
                {group.subdomains.map((sub, i) => (
                  <div 
                    key={sub.domain}
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '10px', 
                      padding: '6px 16px',
                      paddingLeft: '14px'
                    }}
                  >
                    <img 
                      src={`https://www.google.com/s2/favicons?domain=${sub.domain}&sz=32`} 
                      style={{ width: '14px', height: '14px', borderRadius: '2px', opacity: 0.8 }}
                      alt=""
                      onError={(e) => { e.target.style.display = 'none'; }}
                    />
                    <span className="type-caption" style={{ 
                      flex: 1, 
                      color: 'var(--text-secondary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}>
                      {sub.domain}
                    </span>
                    <span className="type-caption" style={{ 
                      color: 'var(--text-tertiary)'
                    }}>
                      {formatTime(sub.seconds)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default DomainAccordion;
