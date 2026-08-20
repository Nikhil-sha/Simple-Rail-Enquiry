const API_BASE = "https://railradar.in/app/v1";

const HEADERS = {
  "Accept": "application/json",
  "Content-Type": "application/json",
  "X-App-Version": "1.0.0",
  "X-Platform": "web",
  "Referer": "https://railradar.in/between"
};

const routes = {
  '#/search': 'page-search',
  '#/status': 'page-status',
  '#/pnr': 'page-pnr',
  '#/station': 'page-station',
  '#/seatmap': 'page-seatmap'
};

// Local Storage History Helper Engine
const StorageManager = {
  PREFIX: 'railenquiry_history_',
  save(key, item) {
    try {
      let items = this.get(key);
      items = items.filter(i => JSON.stringify(i) !== JSON.stringify(item));
      items.unshift(item);
      if (items.length > 5) items = items.slice(0, 5);
      localStorage.setItem(this.PREFIX + key, JSON.stringify(items));
    } catch (e) {
      console.warn('LocalStorage unavailable:', e);
    }
  },
  get(key) {
    try {
      const val = localStorage.getItem(this.PREFIX + key);
      return val ? JSON.parse(val) : [];
    } catch (e) {
      return [];
    }
  }
};

// Create DOM Elements
function createElement(tag, classes = [], attributes = {}, children = []) {
  const el = document.createElement(tag);
  if (classes.length) el.classList.add(...classes);
  Object.entries(attributes).forEach(([k, v]) => el.setAttribute(k, v));
  children.forEach(child => {
    if (typeof child === 'string') {
      el.appendChild(document.createTextNode(child));
    } else if (child instanceof Node) {
      el.appendChild(child);
    }
  });
  return el;
}

// Render Storage Badges to UI
function renderHistoryBadges(type, containerId, onSelectCallback) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const history = StorageManager.get(type);
  
  if (!history.length) {
    container.replaceChildren();
    return;
  }
  
  const label = createElement('p', ['text-[9px]', 'font-bold', 'text-slate-400', 'uppercase', 'px-1'], {}, ['Recent Searches:']);
  const badgeContainer = createElement('div', ['flex', 'flex-wrap', 'gap-1.5', 'pt-1']);
  
  history.forEach(item => {
    let badgeText = '';
    if (type === 'search') badgeText = `${item.from} ➔ ${item.to}`;
    else if (type === 'status') badgeText = `Train #${item.trainNo}`;
    else if (type === 'pnr') badgeText = `PNR ${item.pnr}`;
    else if (type === 'station') badgeText = `Station ${item.station}`;
    else if (type === 'seatmap') badgeText = `${item.train} (${item.classCode}) ${item.from}-${item.to}`;
    
    const badge = createElement('button', [
      'text-[10px]', 'font-semibold', 'bg-slate-200/70', 'hover:bg-brand-50',
      'hover:text-brand-600', 'text-slate-600', 'px-2.5', 'py-1', 'rounded-lg',
      'transition-all', 'flex', 'items-center', 'space-x-1'
    ], { type: 'button' }, [
      createElement('i', ['fa-solid', 'fa-clock-rotate-left', 'text-[8px]']),
      badgeText
    ]);
    
    badge.addEventListener('click', () => onSelectCallback(item));
    badgeContainer.appendChild(badge);
  });
  
  container.replaceChildren(label, badgeContainer);
}

function router() {
  const hash = window.location.hash || '#/search';
  const targetPageId = routes[hash] || 'page-search';
  
  document.querySelectorAll('.view-stage').forEach(page => {
    if (page.id === targetPageId) {
      page.classList.remove('view-hidden');
      page.classList.add('view-active');
    } else {
      page.classList.remove('view-active');
      page.classList.add('view-hidden');
    }
  });
  
  document.querySelectorAll('.tab-btn').forEach(btn => {
    if (btn.getAttribute('href') === hash) {
      btn.classList.remove('text-slate-400');
      btn.classList.add('text-brand-600', 'bg-brand-50/80');
    } else {
      btn.classList.remove('text-brand-600', 'bg-brand-50/80');
      btn.classList.add('text-slate-400');
    }
  });
}

function swapStations() {
  const fromInput = document.getElementById('search-from');
  const toInput = document.getElementById('search-to');
  const temp = fromInput.value;
  fromInput.value = toInput.value;
  toInput.value = temp;
}

function toggleModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.toggle('hidden');
}

// Fetch Wrapper
async function apiFetch(endpoint, timeoutMs = 10000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  
  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      headers: HEADERS,
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      throw new Error(`Server returned HTTP ${response.status}`);
    }
    return await response.json();
  } catch (err) {
    clearTimeout(timeoutId);
    console.error("API Fetch Error:", err);
    if (err.name === 'AbortError') {
      throw new Error("Request timed out. Please try again.");
    }
    throw err;
  }
}

// State Displays
function renderLoadingState(message) {
  const card = createElement('div', ['bg-white', 'border', 'border-slate-200/80', 'rounded-2xl', 'p-6', 'text-center', 'space-y-2', 'shadow-sm']);
  const icon = createElement('i', ['fa-solid', 'fa-spinner', 'fa-spin', 'text-brand-600', 'text-xl']);
  const text = createElement('p', ['text-xs', 'text-slate-500', 'font-medium'], {}, [message]);
  card.append(icon, text);
  return card;
}

function renderErrorState(message) {
  const card = createElement('div', ['bg-rose-50', 'border', 'border-rose-200', 'text-rose-700', 'rounded-2xl', 'p-4', 'text-center', 'text-xs', 'font-medium', 'space-y-1']);
  const icon = createElement('i', ['fa-solid', 'fa-triangle-exclamation', 'text-base', 'mr-1']);
  const text = createElement('p', [], {}, [message]);
  card.append(icon, text);
  return card;
}

function renderExecutionMeta(meta) {
  if (!meta) return createElement('div');
  
  const container = createElement('div', ['flex', 'items-center', 'justify-between', 'text-[10px]', 'text-slate-400', 'font-mono', 'px-1', 'mt-2']);
  
  const execSpan = createElement('span', [], {}, [
    createElement('i', ['fa-solid', 'fa-microchip', 'mr-1']),
    `Exec: ${meta.executionTime || 0}ms`
  ]);
  const srcSpan = createElement('span', [], {}, [
    createElement('i', ['fa-solid', 'fa-database', 'mr-1']),
    `Src: ${meta.source || 'db'}`
  ]);
  const traceSpan = createElement('span', [], {}, [
    createElement('i', ['fa-solid', 'fa-fingerprint', 'mr-1']),
    `${(meta.traceId || '').substring(0, 8)}...`
  ]);
  
  container.append(execSpan, srcSpan, traceSpan);
  return container;
}

// 1. SEARCH TRAINS
async function fetchTrainsBetween() {
  const from = document.getElementById('search-from').value.trim().toUpperCase();
  const to = document.getElementById('search-to').value.trim().toUpperCase();
  const date = document.getElementById('search-date').value;
  const container = document.getElementById('search-results-container');
  
  if (!from || !to) {
    container.replaceChildren(renderErrorState("Please specify both origin and destination stations."));
    return;
  }
  
  StorageManager.save('search', { from, to, date });
  updateAllHistories();
  
  container.replaceChildren(renderLoadingState(`Locating running trains between ${from} and ${to}...`));
  
  try {
    const res = await apiFetch(`/trains/between/${from}/${to}?date=${date}`);
    if (!res || !res.success || !res.data || !res.data.trains || !res.data.trains.length) {
      container.replaceChildren(renderErrorState(`No direct trains found matching criteria (${from} ➔ ${to}).`));
      return;
    }
    
    const count = res.data.count || res.data.trains.length;
    const fragment = document.createDocumentFragment();
    
    const header = createElement('div', ['flex', 'items-center', 'justify-between', 'text-xs', 'px-1'], {}, [
      createElement('span', ['font-bold', 'text-slate-700'], {}, [`${count} Direct Train${count > 1 ? 's' : ''} Found`]),
      createElement('span', ['text-[10px]', 'font-bold', 'text-brand-600', 'bg-brand-50', 'px-2', 'py-0.5', 'rounded-md'], {}, [`${res.data.from.name} ➔ ${res.data.to.name}`])
    ]);
    fragment.appendChild(header);
    
    res.data.trains.forEach(item => {
      const card = createElement('div', ['bg-white', 'border', 'border-slate-200/80', 'rounded-2xl', 'p-4', 'space-y-3', 'shadow-sm', 'hover:border-brand-300', 'transition-all']);
      
      const topRow = createElement('div', ['flex', 'justify-between', 'items-start']);
      const trainMeta = createElement('div', [], {}, [
        createElement('div', ['flex', 'items-center', 'space-x-2'], {}, [
          createElement('span', ['bg-slate-900', 'text-white', 'text-[10px]', 'font-bold', 'px-2', 'py-0.5', 'rounded-md'], {}, [item.train.number]),
          createElement('h4', ['text-xs', 'font-bold', 'text-slate-900'], {}, [item.train.name])
        ]),
        createElement('p', ['text-[10px]', 'text-slate-500', 'font-medium', 'mt-1'], {}, [
          'Type: ', createElement('span', ['text-slate-700', 'font-semibold'], {}, [item.train.type || 'Express'])
        ])
      ]);
      const distMeta = createElement('div', ['text-right'], {}, [
        createElement('span', ['text-xs', 'font-extrabold', 'text-brand-700', 'bg-brand-50', 'border', 'border-brand-100', 'px-2.5', 'py-1', 'rounded-xl', 'block'], {}, [`${item.distance} KM`]),
        createElement('span', ['text-[9px]', 'text-slate-400', 'font-medium'], {}, [`${item.totalHaltsBetween} Intermediate Halts`])
      ]);
      topRow.append(trainMeta, distMeta);
      
      const schedBar = createElement('div', ['flex', 'justify-between', 'items-center', 'bg-slate-50/80', 'border', 'border-slate-100', 'rounded-xl', 'p-3', 'text-xs']);
      const dep = createElement('div', [], {}, [
        createElement('p', ['font-black', 'text-sm', 'text-slate-900'], {}, [item.from.departure]),
        createElement('p', ['text-[10px]', 'font-bold', 'text-slate-700', 'uppercase'], {}, [`${item.from.name} (${item.from.code})`]),
        createElement('p', ['text-[9px]', 'text-slate-400'], {}, [`Day ${item.from.day} • Seq #${item.from.sequence}`])
      ]);
      
      const durationLine = createElement('div', ['flex', 'flex-col', 'items-center', 'px-2'], {}, [
        createElement('span', ['text-[10px]', 'font-bold', 'text-slate-500'], {}, [`${Math.floor(item.duration / 60)}h ${item.duration % 60}m`]),
        createElement('div', ['w-16', 'h-0.5', 'bg-slate-300', 'relative', 'my-1'], {}, [
          createElement('div', ['absolute', '-right-1', '-top-1', 'w-2', 'h-2', 'border-t-2', 'border-r-2', 'border-slate-400', 'rotate-45'])
        ]),
        createElement('span', ['text-[9px]', 'text-brand-600', 'font-semibold'], {}, ['Direct Route'])
      ]);
      
      const arr = createElement('div', ['text-right'], {}, [
        createElement('p', ['font-black', 'text-sm', 'text-slate-900'], {}, [item.to.arrival]),
        createElement('p', ['text-[10px]', 'font-bold', 'text-slate-700', 'uppercase'], {}, [`${item.to.name} (${item.to.code})`]),
        createElement('p', ['text-[9px]', 'text-slate-400'], {}, [`Day ${item.to.day} • Seq #${item.to.sequence}`])
      ]);
      
      schedBar.append(dep, durationLine, arr);
      
      const footer = createElement('div', ['flex', 'justify-between', 'items-center', 'pt-1', 'border-t', 'border-slate-100']);
      const daysMap = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
      const daysContainer = createElement('div', ['flex', 'items-center', 'space-x-1'], {}, [
        createElement('span', ['text-[9px]', 'font-bold', 'text-slate-400', 'mr-1'], {}, ['RUNS:'])
      ]);
      
      daysMap.forEach(day => {
        const isActive = item.train.runDays && item.train.runDays.includes(day);
        const badge = createElement('span', [
          'w-4', 'h-4', 'rounded-full', 'flex', 'items-center', 'justify-center', 'text-[8px]', 'font-bold', 'uppercase',
          ...(isActive ? ['bg-brand-600', 'text-white'] : ['bg-slate-100', 'text-slate-300'])
        ], {}, [day[0]]);
        daysContainer.appendChild(badge);
      });
      
      const btnRoute = createElement('button', ['text-[10px]', 'font-bold', 'text-brand-600', 'hover:text-brand-700', 'bg-brand-50', 'px-2.5', 'py-1', 'rounded-lg', 'transition-all'], {}, [
        'Full Route ', createElement('i', ['fa-solid', 'fa-arrow-right', 'text-[8px]', 'ml-1'])
      ]);
      btnRoute.addEventListener('click', () => quickRouteCheck(item.train.number));
      
      footer.append(daysContainer, btnRoute);
      card.append(topRow, schedBar, footer);
      fragment.appendChild(card);
    });
    
    fragment.appendChild(renderExecutionMeta(res.meta));
    container.replaceChildren(fragment);
  } catch (err) {
    container.replaceChildren(renderErrorState(err.message || "Failed to load direct trains."));
  }
}

function quickRouteCheck(trainNo) {
  document.getElementById('status-train-no').value = trainNo;
  window.location.hash = '#/status';
  fetchTrainRoute();
}

// 2. FETCH ROUTE & SCHEDULE
async function fetchTrainRoute() {
  const trainNo = document.getElementById('status-train-no').value.trim();
  const container = document.getElementById('status-results-container');
  
  if (!trainNo) {
    container.replaceChildren(renderErrorState("Please enter a train number."));
    return;
  }
  
  StorageManager.save('status', { trainNo });
  updateAllHistories();
  
  container.replaceChildren(renderLoadingState("Fetching complete train schedule & coach layout..."));
  
  try {
    const res = await apiFetch(`/trains/${trainNo}?haltsOnly=true`);
    if (!res || !res.success || !res.data) {
      container.replaceChildren(renderErrorState(`Unable to locate train profile for ${trainNo}.`));
      return;
    }
    
    const train = res.data.train;
    const route = res.data.route || [];
    const coachList = (train.coachPosition || '').split('-').filter(Boolean);
    const fragment = document.createDocumentFragment();
    
    const headerCard = createElement('div', ['bg-white', 'border', 'border-slate-200/80', 'rounded-2xl', 'p-4', 'space-y-3', 'shadow-sm']);
    const titleRow = createElement('div', ['flex', 'justify-between', 'items-start', 'border-b', 'border-slate-100', 'pb-3'], {}, [
      createElement('div', [], {}, [
        createElement('div', ['flex', 'items-center', 'space-x-2'], {}, [
          createElement('span', ['bg-brand-600', 'text-white', 'text-xs', 'font-black', 'px-2', 'py-0.5', 'rounded-lg'], {}, [train.number]),
          createElement('h3', ['text-sm', 'font-bold', 'text-slate-900'], {}, [train.name])
        ]),
        createElement('p', ['text-[11px]', 'text-slate-500', 'font-semibold', 'mt-1'], {}, [`${train.source.name} (${train.source.code}) ➔ ${train.destination.name} (${train.destination.code})`])
      ]),
      createElement('div', ['text-right'], {}, [
        createElement('span', ['text-xs', 'font-bold', 'text-emerald-700', 'bg-emerald-50', 'border', 'border-emerald-200', 'px-2', 'py-0.5', 'rounded-md', 'inline-block'], {}, [train.type || 'Express']),
        createElement('p', ['text-[9px]', 'text-slate-400', 'mt-1'], {}, [`Return: Train #${train.returnTrain || 'N/A'}`])
      ])
    ]);
    
    const specsGrid = createElement('div', ['grid', 'grid-cols-4', 'gap-2', 'text-center']);
    const specs = [
      { label: 'Distance', val: `${train.distance} KM` },
      { label: 'Duration', val: `${Math.floor(train.duration/60)}h ${train.duration%60}m` },
      { label: 'Avg Speed', val: `${train.avgSpeed} km/h` },
      { label: 'Max Speed', val: `${train.maxSpeed} km/h` }
    ];
    specs.forEach(s => {
      specsGrid.appendChild(createElement('div', ['bg-slate-50', 'p-2', 'rounded-xl', 'border', 'border-slate-100'], {}, [
        createElement('p', ['text-[9px]', 'font-bold', 'text-slate-400', 'uppercase'], {}, [s.label]),
        createElement('p', ['text-xs', 'font-black', 'text-slate-800', 'mt-0.5'], {}, [s.val])
      ]));
    });
    
    const coachWrapper = createElement('div', [], {}, [
      createElement('p', ['text-[10px]', 'font-bold', 'text-slate-400', 'uppercase', 'mb-1.5', 'flex', 'justify-between'], {}, [
        createElement('span', [], {}, [`Coach Composition (${coachList.length} Racks)`]),
        createElement('span', ['text-brand-600'], {}, ['Engine Front ➔'])
      ])
    ]);
    const coachScroller = createElement('div', ['flex', 'overflow-x-auto', 'space-x-1', 'pb-1', 'pt-0.5', 'scrollbar-thin']);
    coachList.forEach(c => {
      let styleClasses = ['bg-slate-100', 'text-slate-700', 'border-slate-200'];
      if (c === 'ENG') styleClasses = ['bg-amber-500', 'text-white', 'border-amber-600'];
      else if (c.startsWith('A') || c.startsWith('H')) styleClasses = ['bg-purple-100', 'text-purple-800', 'border-purple-200'];
      else if (c.startsWith('B') || c.startsWith('M')) styleClasses = ['bg-blue-100', 'text-blue-800', 'border-blue-200'];
      else if (c.startsWith('S')) styleClasses = ['bg-emerald-100', 'text-emerald-800', 'border-emerald-200'];
      
      coachScroller.appendChild(createElement('div', ['flex-none', 'px-2', 'py-1', 'rounded-md', 'text-[9px]', 'font-bold', 'text-center', 'border', ...styleClasses], {}, [c]));
    });
    coachWrapper.appendChild(coachScroller);
    
    headerCard.append(titleRow, specsGrid, coachWrapper);
    fragment.appendChild(headerCard);
    
    const timelineCard = createElement('div', ['bg-white', 'border', 'border-slate-200/80', 'rounded-2xl', 'p-4', 'space-y-3', 'shadow-sm']);
    const timelineHeader = createElement('div', ['flex', 'justify-between', 'items-center', 'border-b', 'border-slate-100', 'pb-2'], {}, [
      createElement('h4', ['text-xs', 'font-bold', 'text-slate-900'], {}, ['Official Route & Stop Timings']),
      createElement('span', ['text-[10px]', 'font-semibold', 'text-slate-500'], {}, [`${train.totalHalts || route.length} Halts`])
    ]);
    
    const timelineContainer = createElement('div', ['space-y-0', 'relative', 'border-l-2', 'border-brand-200', 'ml-3', 'pl-4']);
    route.forEach(r => {
      const node = createElement('div', ['relative', 'pb-4', 'last:pb-0'], {}, [
        createElement('div', ['absolute', '-left-[21px]', 'top-0.5', 'w-2.5', 'h-2.5', 'rounded-full', 'bg-white', 'border-2', 'border-brand-600']),
        createElement('div', ['flex', 'justify-between', 'items-start', 'text-xs'], {}, [
          createElement('div', [], {}, [
            createElement('p', ['font-bold', 'text-slate-900'], {}, [
              r.station.name, ' ', createElement('span', ['text-brand-600', 'font-mono'], {}, [`(${r.station.code})`])
            ]),
            createElement('p', ['text-[10px]', 'text-slate-400'], {}, [
              `PF #${r.platform || 'N/A'} • ${r.distance} KM • Seq #${r.sequence} ${r.speedToNextStationKmph ? `• Next: ${r.speedToNextStationKmph}km/h` : ''}`
            ])
          ]),
          createElement('div', ['text-right'], {}, [
            createElement('p', ['font-black', 'text-slate-800'], {}, [r.arrival || r.departure || 'Origin']),
            createElement('p', ['text-[9px]', 'text-slate-400', 'font-medium'], {}, [`Day ${r.arrivalDay || r.departureDay || 1}`])
          ])
        ])
      ]);
      timelineContainer.appendChild(node);
    });
    
    timelineCard.append(timelineHeader, timelineContainer);
    fragment.appendChild(timelineCard);
    
    fragment.appendChild(renderExecutionMeta(res.meta));
    container.replaceChildren(fragment);
  } catch (err) {
    container.replaceChildren(renderErrorState(err.message || "Failed to load route."));
  }
}

// 3. FETCH PNR STATUS
async function fetchPNRStatus() {
  const pnr = document.getElementById('pnr-input').value.trim();
  const container = document.getElementById('pnr-results-container');
  
  if (!pnr || pnr.length !== 10) {
    container.replaceChildren(renderErrorState("Please enter a valid 10-digit PNR number."));
    return;
  }
  
  StorageManager.save('pnr', { pnr });
  updateAllHistories();
  
  container.replaceChildren(renderLoadingState(`Connecting to IRCTC PRS servers for PNR ${pnr}...`));
  
  try {
    const res = await apiFetch(`/pnr/${pnr}`);
    if (!res || !res.success || !res.data) {
      container.replaceChildren(renderErrorState("Invalid PNR or details not found in PRS system."));
      return;
    }
    
    const pnrData = res.data;
    const chartPrepared = pnrData.charting?.isPrepared;
    const fragment = document.createDocumentFragment();
    
    const card = createElement('div', ['bg-white', 'border', 'border-slate-200/80', 'rounded-2xl', 'p-4', 'space-y-3', 'shadow-sm']);
    
    const pnrHeader = createElement('div', ['flex', 'justify-between', 'items-start', 'border-b', 'border-slate-100', 'pb-3'], {}, [
      createElement('div', [], {}, [
        createElement('span', ['text-[9px]', 'font-extrabold', 'uppercase', 'tracking-widest', 'text-slate-400'], {}, ['PNR NUMBER']),
        createElement('h3', ['text-base', 'font-black', 'text-slate-900', 'font-mono', 'tracking-tight'], {}, [pnrData.pnrNumber]),
        createElement('p', ['text-xs', 'font-bold', 'text-brand-700', 'mt-0.5'], {}, [`${pnrData.train.number} - ${pnrData.train.name}`])
      ]),
      createElement('div', ['text-right'], {}, [
        createElement('span', [
          'text-xs', 'font-bold', 'px-2.5', 'py-1', 'rounded-xl', 'border', 'inline-block',
          ...(chartPrepared ? ['bg-emerald-50', 'text-emerald-700', 'border-emerald-200'] : ['bg-amber-50', 'text-amber-700', 'border-amber-200'])
        ], {}, [pnrData.charting?.status || 'Chart Pending']),
        createElement('p', ['text-[9px]', 'text-slate-400', 'mt-1'], {}, [`Generated: ${new Date(pnrData.generatedAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`])
      ])
    ]);
    
    const tripOverview = createElement('div', ['bg-slate-50', 'rounded-xl', 'p-3', 'border', 'border-slate-100', 'text-xs', 'space-y-2'], {}, [
      createElement('div', ['grid', 'grid-cols-2', 'gap-2'], {}, [
        createElement('div', [], {}, [
          createElement('p', ['text-[9px]', 'font-bold', 'text-slate-400', 'uppercase'], {}, ['Boarding Station']),
          createElement('p', ['font-bold', 'text-slate-800'], {}, [`${pnrData.train.boardingPoint.name} (${pnrData.train.boardingPoint.code})`])
        ]),
        createElement('div', [], {}, [
          createElement('p', ['text-[9px]', 'font-bold', 'text-slate-400', 'uppercase'], {}, ['Reservation Up to']),
          createElement('p', ['font-bold', 'text-slate-800'], {}, [`${pnrData.train.reservationUpto.name} (${pnrData.train.reservationUpto.code})`])
        ])
      ]),
      createElement('div', ['grid', 'grid-cols-3', 'gap-2', 'pt-2', 'border-t', 'border-slate-200/60'], {}, [
        createElement('div', [], {}, [
          createElement('p', ['text-[9px]', 'font-bold', 'text-slate-400', 'uppercase'], {}, ['Journey Date']),
          createElement('p', ['font-bold', 'text-slate-800'], {}, [pnrData.train.journeyDate])
        ]),
        createElement('div', [], {}, [
          createElement('p', ['text-[9px]', 'font-bold', 'text-slate-400', 'uppercase'], {}, ['Class']),
          createElement('p', ['font-bold', 'text-slate-800'], {}, [pnrData.train.journeyClass])
        ]),
        createElement('div', [], {}, [
          createElement('p', ['text-[9px]', 'font-bold', 'text-slate-400', 'uppercase'], {}, ['Total Fare']),
          createElement('p', ['font-bold', 'text-emerald-700'], {}, [`₹ ${pnrData.train.bookingFare}`])
        ])
      ])
    ]);
    
    const passengerWrapper = createElement('div', [], {}, [
      createElement('p', ['text-[10px]', 'font-bold', 'text-slate-400', 'uppercase', 'mb-2'], {}, [`Passenger Breakdown (${pnrData.passengers.length})`])
    ]);
    const passengerList = createElement('div', ['space-y-2']);
    
    pnrData.passengers.forEach(p => {
      const statusClass = p.isConfirmed ? 'text-emerald-600' : p.isRAC ? 'text-amber-600' : 'text-rose-600';
      const passItem = createElement('div', ['bg-white', 'border', 'border-slate-200', 'rounded-xl', 'p-3', 'flex', 'justify-between', 'items-center', 'text-xs'], {}, [
        createElement('div', [], {}, [
          createElement('p', ['font-bold', 'text-slate-900'], {}, [`Passenger #${p.serialNumber}`]),
          createElement('p', ['text-[10px]', 'text-slate-400'], {}, [
            `Quota: ${p.booking.quota || 'GN'} • Booking: `,
            createElement('span', ['font-semibold', 'text-slate-600'], {}, [p.booking.formatted])
          ])
        ]),
        createElement('div', ['text-right'], {}, [
          createElement('span', ['text-xs', 'font-black', statusClass], {}, [p.current.formatted]),
          createElement('p', ['text-[10px]', 'text-slate-500', 'font-medium'], {}, [
            'Berth: ', createElement('span', ['font-bold', 'text-slate-800'], {}, [p.current.berthNo || 'N/A'])
          ])
        ])
      ]);
      passengerList.appendChild(passItem);
    });
    passengerWrapper.appendChild(passengerList);
    
    card.append(pnrHeader, tripOverview, passengerWrapper);
    fragment.appendChild(card);
    fragment.appendChild(renderExecutionMeta(res.meta));
    
    container.replaceChildren(fragment);
  } catch (err) {
    container.replaceChildren(renderErrorState(err.message || "Failed to query PNR status."));
  }
}

// 4. FETCH LIVE BOARD
async function fetchLiveBoard() {
  const station = document.getElementById('board-station').value.trim().toUpperCase();
  const container = document.getElementById('board-results-container');
  const metaContainer = document.getElementById('board-meta-container');
  
  if (!station) {
    container.replaceChildren(renderErrorState("Please enter a station code."));
    metaContainer.replaceChildren();
    return;
  }
  
  StorageManager.save('station', { station });
  updateAllHistories();
  
  container.replaceChildren(renderLoadingState(`Retrieving real-time arrival/departure board for ${station}...`));
  metaContainer.replaceChildren();
  
  try {
    const res = await apiFetch(`/stations/${station}/live?hours=2&includeIntermediate=false`);
    if (!res || !res.success || !res.data || !res.data.trains || !res.data.trains.length) {
      container.replaceChildren(renderErrorState(`No active trains found for station ${station} in next 2 hours.`));
      return;
    }
    
    const st = res.data.station;
    const win = res.data.window;
    const fragment = document.createDocumentFragment();
    
    metaContainer.replaceChildren(
      createElement('div', ['bg-white', 'border', 'border-slate-200/80', 'rounded-2xl', 'p-3', 'shadow-sm', 'flex', 'justify-between', 'items-center', 'text-xs'], {}, [
        createElement('div', [], {}, [
          createElement('h4', ['font-black', 'text-slate-900'], {}, [`${st.name} (${st.code})`]),
          createElement('p', ['text-[10px]', 'text-slate-400'], {}, [`${st.city} • Elevation: ${st.elevation_m}m`])
        ]),
        createElement('div', ['text-right'], {}, [
          createElement('span', ['text-[10px]', 'font-bold', 'bg-brand-50', 'text-brand-700', 'px-2', 'py-0.5', 'rounded-md'], {}, [`Live Window: ${win.from} - ${win.to}`]),
          createElement('p', ['text-[9px]', 'text-slate-400', 'mt-0.5'], {}, [`${res.data.count} Trains Upcoming`])
        ])
      ])
    );
    
    res.data.trains.forEach(t => {
      const delay = t.live.delayMinutes || 0;
      
      const card = createElement('div', ['bg-white', 'border', 'border-slate-200/80', 'rounded-xl', 'p-3', 'shadow-xs', 'space-y-2', 'hover:border-brand-300', 'transition-all']);
      
      const rowHeader = createElement('div', ['flex', 'justify-between', 'items-start'], {}, [
        createElement('div', [], {}, [
          createElement('div', ['flex', 'items-center', 'space-x-1.5'], {}, [
            createElement('span', ['bg-slate-900', 'text-white', 'text-[9px]', 'font-bold', 'px-1.5', 'py-0.5', 'rounded'], {}, [t.train.number]),
            createElement('p', ['font-bold', 'text-xs', 'text-slate-900'], {}, [t.train.name])
          ]),
          createElement('p', ['text-[10px]', 'text-slate-400', 'mt-0.5'], {}, [`Route: ${t.train.source} ➔ ${t.train.destination}`])
        ]),
        createElement('div', ['text-right'], {}, [
          createElement('span', [
            'text-[10px]', 'font-bold', 'px-2', 'py-0.5', 'rounded-md',
            ...(delay > 0 ? ['bg-amber-50', 'text-amber-700', 'border', 'border-amber-200'] : ['bg-emerald-50', 'text-emerald-700', 'border', 'border-emerald-200'])
          ], {}, [delay > 0 ? `+${delay}m Delayed` : 'On Time']),
          createElement('p', ['text-[9px]', 'font-semibold', 'text-slate-400', 'mt-0.5', 'uppercase'], {}, [t.live.type])
        ])
      ]);
      
      let expectedText = 'On Schedule';
      if (t.live.expectedDepartureTime) {
        expectedText = new Date(t.live.expectedDepartureTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } else if (t.live.expectedArrivalTime) {
        expectedText = new Date(t.live.expectedArrivalTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
      
      const rowBody = createElement('div', ['flex', 'justify-between', 'items-center', 'text-xs', 'bg-slate-50', 'rounded-lg', 'p-2', 'border', 'border-slate-100'], {}, [
        createElement('div', [], {}, [
          createElement('p', ['text-[9px]', 'font-bold', 'text-slate-400', 'uppercase'], {}, ['Platform']),
          createElement('p', ['font-black', 'text-slate-800'], {}, [`PF #${t.stop.platform || 'TBD'}`])
        ]),
        createElement('div', [], {}, [
          createElement('p', ['text-[9px]', 'font-bold', 'text-slate-400', 'uppercase'], {}, ['Scheduled']),
          createElement('p', ['font-bold', 'text-slate-700'], {}, [t.stop.arrival || t.stop.departure || 'N/A'])
        ]),
        createElement('div', ['text-right'], {}, [
          createElement('p', ['text-[9px]', 'font-bold', 'text-slate-400', 'uppercase'], {}, ['Expected / Status']),
          createElement('p', ['font-black', 'text-brand-700'], {}, [expectedText])
        ])
      ]);
      
      card.append(rowHeader, rowBody);
      fragment.appendChild(card);
    });
    
    fragment.appendChild(renderExecutionMeta(res.meta));
    container.replaceChildren(fragment);
  } catch (err) {
    container.replaceChildren(renderErrorState(err.message || "Failed to load live station board."));
  }
}

// 5. FETCH SEAT AVAILABILITY
async function fetchSeatAvailability() {
  const train = document.getElementById('seat-train').value.trim();
  const from = document.getElementById('seat-from').value.trim().toUpperCase();
  const to = document.getElementById('seat-to').value.trim().toUpperCase();
  const date = document.getElementById('seat-date').value;
  const classCode = document.getElementById('seat-class').value;
  const container = document.getElementById('seat-results-container');
  
  if (!train || !from || !to || !date) {
    container.replaceChildren(renderErrorState("Please complete all search fields."));
    return;
  }
  
  StorageManager.save('seatmap', { train, from, to, date, classCode });
  updateAllHistories();
  
  container.replaceChildren(renderLoadingState(`Querying PRS seat availability calendar for ${train} (${classCode})...`));
  
  try {
    const res = await apiFetch(`/trains/${train}/seats?source=${from}&destination=${to}&journeyDate=${date}&classCode=${classCode}&quotaCode=GN`);
    if (!res || !res.success || !res.data || !res.data.calendar) {
      container.replaceChildren(renderErrorState("Seat availability calendar not returned for these parameters."));
      return;
    }
    
    const cal = res.data.calendar;
    const fragment = document.createDocumentFragment();
    
    const card = createElement('div', ['bg-white', 'border', 'border-slate-200/80', 'rounded-2xl', 'p-4', 'space-y-3', 'shadow-sm']);
    
    const cardHeader = createElement('div', ['flex', 'justify-between', 'items-center', 'border-b', 'border-slate-100', 'pb-2'], {}, [
      createElement('div', [], {}, [
        createElement('h4', ['text-xs', 'font-bold', 'text-slate-900'], {}, [res.data.trainName]),
        createElement('p', ['text-[10px]', 'text-slate-400'], {}, [
          `Quota: ${res.data.quotaCode} • Class Code: `,
          createElement('span', ['font-bold', 'text-brand-600'], {}, [res.data.classCode])
        ])
      ]),
      createElement('span', ['text-[9px]', 'font-mono', 'text-slate-400'], {}, [`Generated: ${new Date(res.data.generatedAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}`])
    ]);
    
    const grid = createElement('div', ['grid', 'grid-cols-2', 'gap-2', 'text-xs']);
    cal.forEach(c => {
      const isAvail = c.statusCode === 'AVAILABLE' || c.isAvailable;
      const isRAC = c.statusCode === 'RAC';
      const isWL = c.statusCode === 'WAITLIST';
      
      let stateClasses = ['bg-slate-50', 'border-slate-200', 'text-slate-700'];
      if (isAvail) stateClasses = ['bg-emerald-50/80', 'border-emerald-200', 'text-emerald-900'];
      else if (isRAC) stateClasses = ['bg-amber-50/80', 'border-amber-200', 'text-amber-900'];
      else if (isWL) stateClasses = ['bg-rose-50/80', 'border-rose-200', 'text-rose-900'];
      
      const cell = createElement('div', ['p-2.5', 'rounded-xl', 'border', 'transition-all', ...stateClasses], {}, [
        createElement('div', ['flex', 'justify-between', 'items-center', 'text-[10px]', 'font-bold', 'text-slate-500', 'mb-1'], {}, [
          createElement('span', [], {}, [c.date]),
          createElement('span', [
            'text-[8px]', 'uppercase', 'px-1', 'rounded',
            ...(isAvail ? ['bg-emerald-200', 'text-emerald-800'] : ['bg-slate-200', 'text-slate-700'])
          ], {}, [c.statusCode])
        ]),
        createElement('p', ['font-black', 'text-xs', 'leading-tight'], {}, [c.status])
      ]);
      
      if (c.availableSeats) {
        cell.appendChild(createElement('p', ['text-[9px]', 'font-bold', 'text-emerald-700', 'mt-1'], {}, [`${c.availableSeats} Seats Left`]));
      }
      if (c.waitlistNumber) {
        cell.appendChild(createElement('p', ['text-[9px]', 'font-semibold', 'text-slate-500', 'mt-1'], {}, [`WL #${c.waitlistNumber}`]));
      }
      
      grid.appendChild(cell);
    });
    
    card.append(cardHeader, grid);
    fragment.appendChild(card);
    fragment.appendChild(renderExecutionMeta(res.meta));
    
    container.replaceChildren(fragment);
  } catch (err) {
    container.replaceChildren(renderErrorState(err.message || "Failed to fetch seat availability."));
  }
}

// Update all local storage history renderers
function updateAllHistories() {
  renderHistoryBadges('search', 'history-search', (item) => {
    document.getElementById('search-from').value = item.from || '';
    document.getElementById('search-to').value = item.to || '';
    if (item.date) document.getElementById('search-date').value = item.date;
    fetchTrainsBetween();
  });
  
  renderHistoryBadges('status', 'history-status', (item) => {
    document.getElementById('status-train-no').value = item.trainNo || '';
    fetchTrainRoute();
  });
  
  renderHistoryBadges('pnr', 'history-pnr', (item) => {
    document.getElementById('pnr-input').value = item.pnr || '';
    fetchPNRStatus();
  });
  
  renderHistoryBadges('station', 'history-station', (item) => {
    document.getElementById('board-station').value = item.station || '';
    fetchLiveBoard();
  });
  
  renderHistoryBadges('seatmap', 'history-seatmap', (item) => {
    document.getElementById('seat-train').value = item.train || '';
    document.getElementById('seat-from').value = item.from || '';
    document.getElementById('seat-to').value = item.to || '';
    if (item.classCode) document.getElementById('seat-class').value = item.classCode;
    if (item.date) document.getElementById('seat-date').value = item.date;
    fetchSeatAvailability();
  });
}

// Initialization
document.addEventListener('DOMContentLoaded', () => {
  router();
  updateAllHistories();
  
  window.addEventListener('hashchange', router);
  
  document.getElementById('btn-swap-stations')?.addEventListener('click', swapStations);
  document.getElementById('alert-modal-trigger')?.addEventListener('click', () => toggleModal('alert-modal'));
  document.getElementById('alert-modal-close')?.addEventListener('click', () => toggleModal('alert-modal'));
  
  document.getElementById('form-search')?.addEventListener('submit', (e) => {
    e.preventDefault();
    fetchTrainsBetween();
  });
  document.getElementById('form-status')?.addEventListener('submit', (e) => {
    e.preventDefault();
    fetchTrainRoute();
  });
  document.getElementById('form-pnr')?.addEventListener('submit', (e) => {
    e.preventDefault();
    fetchPNRStatus();
  });
  document.getElementById('form-station')?.addEventListener('submit', (e) => {
    e.preventDefault();
    fetchLiveBoard();
  });
  document.getElementById('form-seatmap')?.addEventListener('submit', (e) => {
    e.preventDefault();
    fetchSeatAvailability();
  });
});