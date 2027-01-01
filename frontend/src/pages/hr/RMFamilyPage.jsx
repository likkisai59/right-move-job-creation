import React, { useState, useEffect, useMemo } from 'react';
import { Users, ArrowLeft, Building, Search, Eye, EyeOff, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import { fetchEmployees } from '../../api/employeesApi';
import { getSecureMediaUrl } from '../../utils/mediaUtils';

const countDescendants = (node) => {
  if (!node.children || node.children.length === 0) return 0;
  return node.children.reduce((sum, child) => sum + 1 + countDescendants(child), 0);
};

const collectDescendantIds = (node, ids = []) => {
  ids.push(node.id);
  if (node.children) {
    node.children.forEach((child) => collectDescendantIds(child, ids));
  }
  return ids;
};

const EmployeeCard = ({ emp, isHighlighted, showViewBtn, isExpanded, onToggleView }) => {
  const fullName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim();
  const initials = `${(emp.firstName || 'R')[0]}${(emp.lastName || 'M')[0]}`.toUpperCase();
  const officeContact = emp.contactNumberOffice
    ? `${emp.countrycodeOfficeContact ? `${emp.countrycodeOfficeContact} ` : ''}${emp.contactNumberOffice}`
    : null;
  const emailId = emp.email || emp.personalEmail || null;

  return (
    <div
      className={`w-60 bg-white rounded-xl border p-3.5 flex flex-col gap-2 hover:border-emerald-300 hover:shadow-md transition-all text-left shrink-0 ${
        isHighlighted ? 'border-emerald-500 ring-2 ring-emerald-400 shadow-md' : 'border-gray-200'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-700 font-bold text-sm shrink-0 overflow-hidden mt-0.5">
          {emp.photoUrl ? (
            <img src={getSecureMediaUrl(emp.photoUrl)} alt={fullName} className="w-full h-full object-cover" />
          ) : (
            initials
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-800 truncate">{fullName || '—'}</p>
          <p className="text-xs text-slate-500 truncate">{emp.designation || '—'}</p>
          {emp.employeeId && <p className="text-[11px] text-slate-400 truncate">ID: {emp.employeeId}</p>}
          {officeContact && <p className="text-[11px] text-slate-600 truncate mt-0.5">{officeContact}</p>}
          {emailId && <p className="text-[11px] text-slate-500 truncate">{emailId}</p>}
          {emp.assignedBusinessUnit && (
            <p className="text-[11px] text-emerald-600 font-medium truncate flex items-center gap-1 mt-1">
              <Building size={10} className="shrink-0" />
              <span className="truncate">{emp.assignedBusinessUnit}</span>
            </p>
          )}
          {(() => {
            const badges = [
              emp.simCardNumber && emp.simCardNumber !== 'NA' ? `SIM: ${emp.simCardNumber}` : null,
              emp.laptopNumber && emp.laptopNumber !== 'NA' ? `Sys: ${emp.laptopNumber}` : null,
              emp.keyboardNumber && emp.keyboardNumber !== 'NA' ? `KB: ${emp.keyboardNumber}` : null,
              emp.mouseNumber && emp.mouseNumber !== 'NA' ? `Mouse: ${emp.mouseNumber}` : null,
            ].filter(Boolean);
            if (badges.length === 0) return null;
            return (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {badges.map((b) => (
                  <span key={b} className="inline-flex items-center px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100 text-[10px] font-medium">
                    {b}
                  </span>
                ))}
              </div>
            );
          })()}
        </div>
      </div>

      {showViewBtn && (
        <button
          type="button"
          onClick={onToggleView}
          className="self-end inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer"
        >
          {isExpanded ? <EyeOff size={12} /> : <Eye size={12} />}
          {isExpanded ? 'Hide' : 'View'}
        </button>
      )}
    </div>
  );
};

const OrgNode = ({ node, depth = 0, expandedIds, onToggleExpand }) => {
  const hasChildren = node.children && node.children.length > 0;
  const isExpanded = expandedIds.has(node.id);
  // Level 0 (Director) always shows its direct reports (Level 1).
  // Level >= 1 only shows children when expanded via "View".
  const shouldShowChildren = hasChildren && (depth === 0 || isExpanded);

  return (
    <div className="flex flex-col items-center">
      <EmployeeCard
        emp={node}
        showViewBtn={depth >= 1 && hasChildren}
        isExpanded={isExpanded}
        onToggleView={() => onToggleExpand(node)}
      />

      {shouldShowChildren && (
        <>
          <div className="w-0.5 h-6 bg-blue-300" />
          <div className="flex items-start justify-center">
            {node.children.map((child, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === node.children.length - 1;
              const isOnly = node.children.length === 1;

              return (
                <div key={child.id} className="flex flex-col items-center relative px-3">
                  {!isOnly && (
                    <div
                      className={`absolute top-0 h-0.5 bg-blue-300 ${
                        isFirst ? 'left-1/2 right-0' : isLast ? 'left-0 right-1/2' : 'left-0 right-0'
                      }`}
                    />
                  )}
                  <div className="w-0.5 h-6 bg-blue-300" />
                  <OrgNode
                    node={child}
                    depth={depth + 1}
                    expandedIds={expandedIds}
                    onToggleExpand={onToggleExpand}
                  />
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

const RMFamilyPage = () => {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [showBetweenNodes, setShowBetweenNodes] = useState(false);
  const [showBelowTarget, setShowBelowTarget] = useState(false);

  useEffect(() => {
    fetchEmployees({ status: 'Active' })
      .then((res) => setEmployees(res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const { roots, parentMap, allNodes } = useMemo(() => {
    if (!employees.length) return { roots: [], parentMap: new Map(), allNodes: [] };

    const nodesById = new Map();
    const lookup = new Map();

    employees.forEach((emp) => {
      const node = { ...emp, children: [] };
      nodesById.set(emp.id, node);
      const fullName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim().toLowerCase();
      if (fullName) lookup.set(fullName, node);
      if (emp.employeeId) lookup.set(String(emp.employeeId).trim().toLowerCase(), node);
      lookup.set(String(emp.id), node);
    });

    const rootNodes = [];
    const pMap = new Map();
    nodesById.forEach((node) => {
      const ref = String(node.reportingTo || node.reporting_to || '').trim().toLowerCase();
      const parent = ref ? lookup.get(ref) : null;
      if (parent && parent.id !== node.id) {
        parent.children.push(node);
        pMap.set(node.id, parent);
      } else {
        rootNodes.push(node);
      }
    });

    // Sort roots so Director / Super Admin appear first
    rootNodes.sort((a, b) => {
      const aTop = a.systemRole === 'super_admin' || (a.designation || '').toLowerCase().includes('director') ? 0 : 1;
      const bTop = b.systemRole === 'super_admin' || (b.designation || '').toLowerCase().includes('director') ? 0 : 1;
      return aTop - bTop;
    });

    return { roots: rootNodes, parentMap: pMap, allNodes: Array.from(nodesById.values()) };
  }, [employees]);

  const handleToggleExpand = (node) => {
    setExpandedIds((prev) => {
      if (prev.has(node.id)) {
        const next = new Set(prev);
        collectDescendantIds(node).forEach((id) => next.delete(id));
        return next;
      }
      return new Set(collectDescendantIds(node));
    });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchInput.trim();
    setActiveQuery(q);
    setShowBetweenNodes(false);
    setShowBelowTarget(false);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setActiveQuery('');
    setShowBetweenNodes(false);
    setShowBelowTarget(false);
  };

  const searchResult = useMemo(() => {
    const q = activeQuery.trim().replace(/\s+/g, ' ').toLowerCase();
    if (!q || !allNodes.length) return null;

    const getNormalizedName = (n) =>
      `${n.firstName || ''} ${n.lastName || ''}`.trim().replace(/\s+/g, ' ').toLowerCase();

    // Prefer exact ID or exact name match, then partial match
    const match =
      allNodes.find((n) => String(n.employeeId || '').trim().toLowerCase() === q) ||
      allNodes.find((n) => getNormalizedName(n) === q) ||
      allNodes.find((n) => {
        const name = getNormalizedName(n);
        const empId = String(n.employeeId || '').trim().toLowerCase();
        return name.includes(q) || empId.includes(q);
      });

    if (!match) return { notFound: true };

    const path = [];
    let curr = match;
    const visited = new Set();
    while (curr && !visited.has(curr.id)) {
      visited.add(curr.id);
      path.unshift(curr);
      curr = parentMap.get(curr.id);
    }

    return { match, path };
  }, [activeQuery, allNodes, parentMap]);

  return (
    <PageContainer>
      <div className="space-y-6 min-h-[calc(100vh-120px)] flex flex-col">
        {/* Header Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-100 border border-emerald-100 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/80 shadow-sm flex items-center justify-center text-emerald-600 shrink-0">
              <Users size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">RM Family</h1>
              <p className="text-sm text-slate-600 mt-0.5">The RIGHT MOVE organisation hierarchy — one family, one goal</p>
            </div>
          </div>
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/home')}>Back</Button>
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by Employee Name or Employee ID..."
              className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>
          <Button type="submit" icon={Search}>Search</Button>
          {activeQuery && (
            <Button type="button" variant="secondary" onClick={handleClearSearch}>
              Reset
            </Button>
          )}
        </form>

        {loading ? (
          <div className="bg-white rounded-xl border border-gray-200 py-8 text-center text-gray-500">Loading RM Family...</div>
        ) : roots.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 py-8 text-center text-gray-500">No active employees found.</div>
        ) : (
          <div className="bg-[#E8F1FF] rounded-2xl border border-[#D6E6FF] p-6 overflow-x-auto flex-1">
            {searchResult ? (
              searchResult.notFound ? (
                <div className="py-8 text-center text-slate-600 text-sm">
                  No employee found matching "<span className="font-semibold">{activeQuery}</span>".
                </div>
              ) : (
                <div className="inline-flex flex-col items-center min-w-full">
                  {(() => {
                    const { match, path } = searchResult;
                    const topNode = path[0];
                    const branchHead = path.length >= 2 ? path[1] : null;
                    const betweenNodes = path.length > 3 ? path.slice(2, path.length - 1) : [];
                    const showMatchSeparately = path.length >= 3;
                    const belowCount = countDescendants(match);

                    return (
                      <>
                        {/* Root / Director */}
                        <EmployeeCard emp={topNode} isHighlighted={topNode.id === match.id} />

                        {/* Level 1 Branch Head */}
                        {branchHead && (
                          <>
                            <div className="w-0.5 h-6 bg-blue-300" />
                            <EmployeeCard emp={branchHead} isHighlighted={branchHead.id === match.id} />
                          </>
                        )}

                        {/* Intermediate nodes between Branch Head and Searched Employee */}
                        {betweenNodes.length > 0 && (
                          <>
                            <div className="w-0.5 h-5 bg-blue-300" />
                            {!showBetweenNodes ? (
                              <button
                                type="button"
                                onClick={() => setShowBetweenNodes(true)}
                                className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-white text-blue-700 border border-blue-200 shadow-sm hover:bg-blue-50 transition-colors cursor-pointer"
                              >
                                +{betweenNodes.length} more (Click to view)
                              </button>
                            ) : (
                              <div className="flex flex-col items-center">
                                <button
                                  type="button"
                                  onClick={() => setShowBetweenNodes(false)}
                                  className="mb-2 px-3 py-1 rounded-full text-xs font-medium bg-white text-slate-600 border border-gray-200 shadow-sm hover:bg-gray-50 transition-colors cursor-pointer inline-flex items-center gap-1"
                                >
                                  <EyeOff size={12} />
                                  Hide
                                </button>
                                {betweenNodes.map((bNode, idx) => (
                                  <React.Fragment key={bNode.id}>
                                    {idx > 0 && <div className="w-0.5 h-5 bg-blue-300" />}
                                    <EmployeeCard emp={bNode} />
                                  </React.Fragment>
                                ))}
                              </div>
                            )}
                          </>
                        )}

                        {/* Searched Employee (when at depth >= 2) */}
                        {showMatchSeparately && (
                          <>
                            <div className="w-0.5 h-6 bg-blue-300" />
                            <EmployeeCard emp={match} isHighlighted />
                          </>
                        )}

                        {/* Hierarchy below Searched Employee */}
                        {belowCount > 0 && (
                          <>
                            <div className="w-0.5 h-5 bg-blue-300" />
                            {!showBelowTarget ? (
                              <button
                                type="button"
                                onClick={() => setShowBelowTarget(true)}
                                className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-white text-emerald-700 border border-emerald-200 shadow-sm hover:bg-emerald-50 transition-colors cursor-pointer"
                              >
                                +{belowCount} more (Click to view)
                              </button>
                            ) : (
                              <div className="flex flex-col items-center">
                                <button
                                  type="button"
                                  onClick={() => setShowBelowTarget(false)}
                                  className="mb-2 px-3 py-1 rounded-full text-xs font-medium bg-white text-slate-600 border border-gray-200 shadow-sm hover:bg-gray-50 transition-colors cursor-pointer inline-flex items-center gap-1"
                                >
                                  <EyeOff size={12} />
                                  Hide
                                </button>
                                <div className="flex items-start justify-center pt-1">
                                  {match.children.map((child, idx) => {
                                    const isFirst = idx === 0;
                                    const isLast = idx === match.children.length - 1;
                                    const isOnly = match.children.length === 1;
                                    return (
                                      <div key={child.id} className="flex flex-col items-center relative px-3">
                                        {!isOnly && (
                                          <div
                                            className={`absolute top-0 h-0.5 bg-blue-300 ${
                                              isFirst ? 'left-1/2 right-0' : isLast ? 'left-0 right-1/2' : 'left-0 right-0'
                                            }`}
                                          />
                                        )}
                                        <div className="w-0.5 h-6 bg-blue-300" />
                                        <OrgNode
                                          node={child}
                                          depth={1}
                                          expandedIds={new Set(collectDescendantIds(child))}
                                          onToggleExpand={handleToggleExpand}
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </>
                    );
                  })()}
                </div>
              )
            ) : (
              <div className="inline-flex flex-col items-center min-w-full gap-10">
                {roots.map((root) => (
                  <OrgNode
                    key={root.id}
                    node={root}
                    depth={0}
                    expandedIds={expandedIds}
                    onToggleExpand={handleToggleExpand}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </PageContainer>
  );
};

export default RMFamilyPage;
