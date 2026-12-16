/* ========================================================================= */
/* SARATH CABS — INTERACTIVE FRONTEND ENGINE                                */
/* ========================================================================= */
(() => {
  const POPULAR_CITIES = [
    'Chennai, Tamil Nadu',
    'Tiruvannamalai, Tamil Nadu',
    'Bangalore, Karnataka',
    'New Delhi, Delhi',
    'Mumbai, Maharashtra',
    'Hyderabad, Telangana',
    'Pune, Maharashtra',
    'Mysore, Karnataka',
    'Coimbatore, Tamil Nadu',
    'Pondicherry, Puducherry',
    'Madurai, Tamil Nadu',
    'Trichy, Tamil Nadu',
    'Salem, Tamil Nadu',
    'Vellore, Tamil Nadu',
    'Kanchipuram, Tamil Nadu',
    'Kodaikanal, Tamil Nadu',
    'Ooty, Tamil Nadu',
    'Rameswaram, Tamil Nadu',
    'Kanyakumari, Tamil Nadu',
    'Thanjavur, Tamil Nadu',
    'Kumbakonam, Tamil Nadu',
    'Tirunelveli, Tamil Nadu',
    'Erode, Tamil Nadu',
    'Yercaud, Tamil Nadu',
    'Hosur, Tamil Nadu',
    'Coorg, Karnataka',
    'Chikmagalur, Karnataka',
    'Mangalore, Karnataka',
    'Kochi, Kerala',
    'Munnar, Kerala',
    'Wayanad, Kerala',
    'Alleppey, Kerala',
    'Trivandrum, Kerala',
    'Tirupati, Andhra Pradesh',
    'Vijayawada, Andhra Pradesh',
    'Visakhapatnam, Andhra Pradesh',
    'Ahmedabad, Gujarat',
    'Vadodara, Gujarat',
    'Surat, Gujarat',
    'Chandigarh, Punjab',
    'Kolkata, West Bengal',
    'Goa',
    'Jaipur, Rajasthan',
    'Udaipur, Rajasthan',
    'Agra, Uttar Pradesh',
    'Varanasi, Uttar Pradesh',
    'Dehradun, Uttarakhand',
    'Haridwar, Uttarakhand',
    'Rishikesh, Uttarakhand',
    'Shimla, Himachal Pradesh',
    'Manali, Himachal Pradesh',
    'Lonavala, Maharashtra',
    'Nashik, Maharashtra',
    'Shirdi, Maharashtra',
  ];

  function getRecentCities() {
    try {
      const arr = JSON.parse(localStorage.getItem('safarri_recent_cities') || '[]');
      return Array.isArray(arr) && arr.length ? arr : ['Chennai, Tamil Nadu', 'Tiruvannamalai, Tamil Nadu'];
    } catch {
      return ['Chennai, Tamil Nadu'];
    }
  }

  function saveRecentCity(city) {
    const clean = String(city || '').trim();
    if (!clean) return;
    const prev = getRecentCities().filter((c) => c.toLowerCase() !== clean.toLowerCase());
    localStorage.setItem('safarri_recent_cities', JSON.stringify([clean, ...prev].slice(0, 4)));
  }

  const AIRPORTS = [
    'Kempegowda International Airport (BLR), Bangalore',
    'Chennai International Airport (MAA), Chennai',
    'Indira Gandhi International Airport (DEL), New Delhi',
    'Chhatrapati Shivaji Maharaj International Airport (BOM), Mumbai',
    'Rajiv Gandhi International Airport (HYD), Hyderabad',
    'Cochin International Airport (COK), Kochi',
    'Sardar Vallabhbhai Patel International Airport (AMD), Ahmedabad',
    'Goa International Airport (GOI), Dabolim',
  ];

  const BASE_POPULAR_CITIES = [...POPULAR_CITIES];
  const BASE_AIRPORTS = [...AIRPORTS];

  async function syncLiveLocations() {
    try {
      const resp = await fetch('/api/locations');
      if (!resp.ok) return;
      const data = await resp.json();
      if (!Array.isArray(data.locations)) return;

      const dbCities = data.locations.filter((l) => l.loc_type !== 'airport').map((l) => l.name);
      const dbAirports = data.locations.filter((l) => l.loc_type === 'airport').map((l) => l.name);

      const mergedCities = [...dbCities];
      for (const c of BASE_POPULAR_CITIES) {
        if (!mergedCities.some((x) => x.toLowerCase() === c.toLowerCase())) mergedCities.push(c);
      }
      POPULAR_CITIES.splice(0, POPULAR_CITIES.length, ...mergedCities);

      const mergedAirports = [...dbAirports];
      for (const a of BASE_AIRPORTS) {
        if (!mergedAirports.some((x) => x.toLowerCase() === a.toLowerCase())) mergedAirports.push(a);
      }
      AIRPORTS.splice(0, AIRPORTS.length, ...mergedAirports);

      if (typeof renderBookingFields === 'function') renderBookingFields();
    } catch {
      // Keep built-in cities fallback
    }
  }

  const TIME_SLOTS = [];
  for (let h = 0; h < 24; h++) {
    for (const m of [0, 30]) {
      const hour12 = h % 12 === 0 ? 12 : h % 12;
      const ampm = h < 12 ? 'AM' : 'PM';
      const minStr = m === 0 ? '00' : '30';
      TIME_SLOTS.push(`${hour12}:${minStr} ${ampm}`);
    }
  }

  const LOCAL_PACKAGES = [
    '2 hrs | 20 km',
    '4 hrs | 40 km',
    '6 hrs | 60 km',
    '8 hrs | 80 km',
    '10 hrs | 100 km',
    '12 hrs | 120 km',
  ];

  const tomorrowIso = (() => {
    const d = new Date(Date.now() + 86_400_000);
    return d.toISOString().slice(0, 10);
  })();
  const todayIso = new Date().toISOString().slice(0, 10);

  const state = {
    tripType: 'oneWay',
    fromCity: '',
    toCity: '',
    stopCity: '',
    hasStop: false,
    pickupDate: tomorrowIso,
    returnDate: tomorrowIso,
    pickupTime: '7:00 AM',
    localPackage: '8 hrs | 80 km',
    airportDirection: 'drop', // 'drop' | 'pickup'
    airportName: 'Kempegowda International Airport (BLR), Bangalore',
    pickupAddress: 'Indiranagar, Bangalore',
    quotes: [],
    selectedCar: null,
    selectedFuel: 'CNG',
    luggageCarrier: false,
    paymentTier: 'PART_PAY', // 'BOOK_ZERO' | 'PART_PAY' | 'FULL_PAY'
    extraAddonsTotal: 0,
    appliedCoupon: '',
    couponDiscount: 0,
    razorpayKeyId: '',
  };

  // DOM refs
  const views = document.querySelectorAll('.page-view');
  const navLinks = document.querySelectorAll('.nav-link');
  const fieldsRow = document.getElementById('bookingFieldsRow');
  const searchForm = document.getElementById('cabSearchForm');
  const searchError = document.getElementById('searchFormError');
  const modalBackdrop = document.getElementById('modalBackdrop');
  const detailModal = document.getElementById('detailModal');
  const detailModalBody = document.getElementById('detailModalBody');
  const expertModal = document.getElementById('expertModal');
  const loginModal = document.getElementById('loginModal');

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------
  function formatDateDisplay(iso) {
    if (!iso || !iso.includes('-')) return iso || '';
    const [y, m, d] = iso.split('-');
    return `${d}-${m}-${y}`;
  }

  function formatINR(num) {
    return '₹' + Number(num || 0).toLocaleString('en-IN');
  }

  function tripTypeLabel(t) {
    return {
      oneWay: 'One way',
      roundTrip: 'Round trip',
      local: 'Local rental',
      airport: 'Airport transfer',
    }[t] || 'One way';
  }

  function switchView(viewId) {
    views.forEach((v) => v.classList.remove('active'));
    const target = document.getElementById(`view-${viewId}`);
    if (target) target.classList.add('active');

    document.body.classList.toggle('solid-header', viewId !== 'home');

    navLinks.forEach((a) => {
      a.classList.toggle('active', a.dataset.nav === viewId);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // -------------------------------------------------------------------------
  // Mobile Drawer
  // -------------------------------------------------------------------------
  const drawer = document.getElementById('mobileDrawer');
  const drawerBackdrop = document.getElementById('mobileDrawerBackdrop');
  function closeDrawer() {
    drawer.classList.remove('open');
    drawerBackdrop.classList.remove('open');
  }
  document.getElementById('mobileMenuToggle').addEventListener('click', () => {
    drawer.classList.add('open');
    drawerBackdrop.classList.add('open');
  });
  document.getElementById('mobileDrawerClose').addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);

  // -------------------------------------------------------------------------
  // Navigation & Presets
  // -------------------------------------------------------------------------
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      closeDrawer();
      switchView(el.dataset.nav);
    });
  });

  document.querySelectorAll('[data-preset]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setTripTab(el.dataset.preset);
      switchView('home');
      document.getElementById('bookingWidget').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });

  document.querySelectorAll('[data-quick-city]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      state.fromCity = el.dataset.quickCity;
      setTripTab('oneWay');
      switchView('home');
      document.getElementById('bookingWidget').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });

  document.querySelectorAll('[data-quick-airport]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const city = el.dataset.quickAirport.split(',')[0];
      const match = AIRPORTS.find((a) => a.toLowerCase().includes(city.toLowerCase()));
      if (match) state.airportName = match;
      state.pickupAddress = city;
      setTripTab('airport');
      switchView('home');
      document.getElementById('bookingWidget').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  });

  // -------------------------------------------------------------------------
  // Booking Widget Dynamic Rendering (ONE WAY / ROUND TRIP / LOCAL / AIRPORT)
  // -------------------------------------------------------------------------
  function timeSelectHtml(selected) {
    return TIME_SLOTS.map((t) => `<option value="${t}" ${t === selected ? 'selected' : ''}>${t}</option>`).join('');
  }

  function renderCityDropdown(items, targetInputId) {
    const recents = targetInputId === 'airportInput' ? [] : getRecentCities();
    return `
      <div class="city-dropdown" data-dropdown-for="${targetInputId}">
        ${recents.length ? `
          <div class="city-dropdown-head">RECENT SEARCHES <span>—</span></div>
          ${recents.map((c) => `<div class="city-option city-option-recent" data-pick="${c}">🕒 ${c}</div>`).join('')}
        ` : ''}
        <div class="city-dropdown-head">${targetInputId === 'airportInput' ? 'POPULAR AIRPORTS' : 'POPULAR CITIES'} <span>—</span></div>
        ${items.map((c) => `<div class="city-option" data-pick="${c}">📍 ${c}</div>`).join('')}
      </div>
    `;
  }

  function formatFriendlyDate(iso) {
    if (!iso) return 'Select Date';
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${days[dt.getDay()]}, ${String(d).padStart(2, '0')} ${mons[m - 1]}`;
  }

  function renderDateFieldHtml(id, label, isoVal) {
    return `
      <div class="bf-col bf-col-sm">
        <label class="bf-label" for="${id}_input">${label}</label>
        <div class="bf-input-wrap">
          <input id="${id}_input" class="bf-input" type="text" value="${formatDateDisplay(isoVal)}" placeholder="dd-mm-yyyy" data-open-cal="${id}" />
          <button type="button" class="bf-icon" style="background:none;border:none;cursor:pointer;pointer-events:auto;" data-open-cal="${id}" aria-label="Open Calendar">📅</button>
        </div>
        <div class="picker-popover" id="${id}_popover"></div>
      </div>
    `;
  }

  function renderTimeFieldHtml() {
    return `
      <div class="bf-col bf-col-sm">
        <label class="bf-label" for="pickupTime_input">PICK UP TIME</label>
        <div class="bf-input-wrap">
          <input id="pickupTime_input" class="bf-input" type="text" value="${state.pickupTime}" placeholder="e.g. 7:15 AM" data-open-time="pickupTime" />
          <button type="button" class="bf-icon" style="background:none;border:none;cursor:pointer;pointer-events:auto;" data-open-time="pickupTime" aria-label="Open Time Picker">🕒</button>
        </div>
        <div class="picker-popover time-popover" id="pickupTime_popover"></div>
      </div>
    `;
  }

  function buildCalendarPopover(fieldId, stateKey, minIso) {
    const pop = document.getElementById(`${fieldId}_popover`);
    if (!pop) return;
    const currentIso = state[stateKey] || tomorrowIso;
    const [cy, cm] = currentIso.split('-').map(Number);
    let viewYear = cy;
    let viewMonth = cm - 1;

    function draw() {
      const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      const firstDay = new Date(viewYear, viewMonth, 1).getDay();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

      let cells = '';
      for (let i = 0; i < firstDay; i++) cells += '<span></span>';
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const disabled = iso < minIso;
        const isSel = iso === state[stateKey];
        const isToday = iso === todayIso;
        cells += `<button type="button" class="cal-day ${isSel ? 'selected' : ''} ${isToday ? 'today' : ''}" data-pick-date="${iso}" ${disabled ? 'disabled' : ''}>${d}</button>`;
      }

      pop.innerHTML = `
        <div class="cal-quick-row">
          <button type="button" class="cal-quick-btn" data-quick-day="0">Today</button>
          <button type="button" class="cal-quick-btn" data-quick-day="1">Tomorrow</button>
          <button type="button" class="cal-quick-btn" data-quick-day="2">In 2 Days</button>
        </div>
        <div class="cal-header">
          <button type="button" class="cal-nav-btn" data-cal-nav="-1">‹</button>
          <strong>${monthNames[viewMonth]} ${viewYear}</strong>
          <button type="button" class="cal-nav-btn" data-cal-nav="1">›</button>
        </div>
        <div class="cal-weekdays"><span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span></div>
        <div class="cal-days-grid">${cells}</div>
      `;

      pop.querySelectorAll('[data-cal-nav]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          viewMonth += Number(b.dataset.calNav);
          if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; }
          if (viewMonth > 11) { viewMonth = 0; viewYear += 1; }
          draw();
        });
      });

      const pickIso = (iso) => {
        if (iso < minIso) return;
        state[stateKey] = iso;
        if (stateKey === 'pickupDate' && state.returnDate < iso) state.returnDate = iso;
        const inp = document.getElementById(`${fieldId}_input`);
        if (inp) inp.value = formatDateDisplay(iso);
        const retInp = document.getElementById('returnDateInput_input');
        if (retInp) retInp.value = formatDateDisplay(state.returnDate);
        pop.classList.remove('open');
      };

      pop.querySelectorAll('[data-pick-date]').forEach((b) => {
        b.addEventListener('click', (e) => { e.stopPropagation(); pickIso(b.dataset.pickDate); });
      });
      pop.querySelectorAll('[data-quick-day]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          const dt = new Date(Date.now() + Number(b.dataset.quickDay) * 86_400_000);
          pickIso(dt.toISOString().slice(0, 10));
        });
      });
    }
    draw();
  }

  function buildTimePopover() {
    const pop = document.getElementById('pickupTime_popover');
    if (!pop) return;
    const PERIODS = {
      morning: ['5:00 AM', '5:30 AM', '6:00 AM', '6:30 AM', '7:00 AM', '7:30 AM', '8:00 AM', '8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM'],
      afternoon: ['12:00 PM', '12:30 PM', '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM', '4:00 PM', '4:30 PM'],
      evening: ['5:00 PM', '5:30 PM', '6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM'],
      night: ['9:00 PM', '9:30 PM', '10:00 PM', '10:30 PM', '11:00 PM', '11:30 PM', '12:00 AM', '1:00 AM', '2:00 AM', '3:00 AM', '4:00 AM'],
    };
    let activePeriod = 'morning';
    if (PERIODS.afternoon.includes(state.pickupTime)) activePeriod = 'afternoon';
    else if (PERIODS.evening.includes(state.pickupTime)) activePeriod = 'evening';
    else if (PERIODS.night.includes(state.pickupTime)) activePeriod = 'night';

    function draw() {
      pop.innerHTML = `
        <div class="time-period-tabs">
          <button type="button" class="time-period-btn ${activePeriod === 'morning' ? 'active' : ''}" data-tp="morning">🌅 Morn</button>
          <button type="button" class="time-period-btn ${activePeriod === 'afternoon' ? 'active' : ''}" data-tp="afternoon">☀️ Aftn</button>
          <button type="button" class="time-period-btn ${activePeriod === 'evening' ? 'active' : ''}" data-tp="evening">🌇 Eve</button>
          <button type="button" class="time-period-btn ${activePeriod === 'night' ? 'active' : ''}" data-tp="night">🌙 Night</button>
        </div>
        <div class="time-chips-grid">
          ${PERIODS[activePeriod].map((t) => `<button type="button" class="time-chip ${t === state.pickupTime ? 'selected' : ''}" data-pick-time="${t}">${t}</button>`).join('')}
        </div>
      `;
      pop.querySelectorAll('[data-tp]').forEach((b) => {
        b.addEventListener('click', (e) => { e.stopPropagation(); activePeriod = b.dataset.tp; draw(); });
      });
      pop.querySelectorAll('[data-pick-time]').forEach((b) => {
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          state.pickupTime = b.dataset.pickTime;
          const inp = document.getElementById('pickupTime_input');
          if (inp) inp.value = state.pickupTime;
          pop.classList.remove('open');
        });
      });
    }
    draw();
  }

  function renderBookingFields() {
    searchError.hidden = true;
    const t = state.tripType;

    if (t === 'oneWay' || t === 'roundTrip') {
      fieldsRow.innerHTML = `
        <div class="bf-col">
          <label class="bf-label" for="pickupInput">FROM</label>
          <div class="bf-input-wrap">
            <input id="pickupInput" class="bf-input" type="text" placeholder="Enter Pickup Location" value="${state.fromCity}" />
            <span class="bf-icon">🔍</span>
          </div>
          ${renderCityDropdown(POPULAR_CITIES, 'pickupInput')}
        </div>

        <button type="button" class="swap-btn" id="swapCitiesBtn" title="Swap From and To">⇄</button>

        ${t === 'roundTrip' && state.hasStop ? `
        <div class="bf-col">
          <label class="bf-label" for="stopInput">STOP 1</label>
          <div class="bf-input-wrap">
            <input id="stopInput" class="bf-input" type="text" placeholder="Enter Stop Location" value="${state.stopCity}" />
            <button type="button" class="bf-icon" id="btnRemoveStop" style="background:none;border:none;cursor:pointer;pointer-events:auto;font-weight:800;" title="Remove Stop">−</button>
          </div>
          ${renderCityDropdown(POPULAR_CITIES, 'stopInput')}
        </div>` : ''}

        <div class="bf-col">
          <label class="bf-label" for="dropInput">TO</label>
          <div class="bf-input-wrap">
            <input id="dropInput" class="bf-input" type="text" placeholder="Enter Drop Location" value="${state.toCity}" />
            <button type="button" class="bf-icon" id="btnAddStop" style="background:none;border:none;cursor:pointer;pointer-events:auto;font-size:17px;font-weight:800;" title="Add Stop / Multi-City">⊕</button>
          </div>
          ${renderCityDropdown(POPULAR_CITIES, 'dropInput')}
        </div>

        ${renderDateFieldHtml('pickupDateInput', 'PICK UP DATE', state.pickupDate)}
        ${t === 'roundTrip' ? renderDateFieldHtml('returnDateInput', 'RETURN DATE', state.returnDate) : ''}
        ${renderTimeFieldHtml()}
      `;
    } else if (t === 'local') {
      fieldsRow.innerHTML = `
        <div class="bf-col">
          <label class="bf-label" for="pickupInput">CITY</label>
          <div class="bf-input-wrap">
            <input id="pickupInput" class="bf-input" type="text" placeholder="Enter Pickup City" value="${state.fromCity}" />
            <span class="bf-icon">🔍</span>
          </div>
          ${renderCityDropdown(POPULAR_CITIES, 'pickupInput')}
        </div>

        <div class="bf-col">
          <label class="bf-label" for="localPackageSelect">SELECT PACKAGE</label>
          <div class="bf-input-wrap">
            <select id="localPackageSelect" class="bf-select">
              ${LOCAL_PACKAGES.map((p) => `<option value="${p}" ${p === state.localPackage ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </div>
        </div>

        ${renderDateFieldHtml('pickupDateInput', 'PICK UP DATE', state.pickupDate)}
        ${renderTimeFieldHtml()}
      `;
    } else if (t === 'airport') {
      const isDrop = state.airportDirection === 'drop';
      fieldsRow.innerHTML = `
        <div class="bf-col bf-col-sm">
          <label class="bf-label" for="airportDirSelect">TRIP</label>
          <div class="bf-input-wrap">
            <select id="airportDirSelect" class="bf-select">
              <option value="drop" ${isDrop ? 'selected' : ''}>Drop to Airport</option>
              <option value="pickup" ${!isDrop ? 'selected' : ''}>Pickup from Airport</option>
            </select>
          </div>
        </div>

        ${isDrop ? `
        <div class="bf-col">
          <label class="bf-label" for="pickupInput">PICKUP ADDRESS</label>
          <div class="bf-input-wrap">
            <input id="pickupInput" class="bf-input" type="text" placeholder="Enter Pickup Location" value="${state.pickupAddress}" />
          </div>
        </div>
        <div class="bf-col">
          <label class="bf-label" for="airportInput">DROP AIRPORT</label>
          <div class="bf-input-wrap">
            <input id="airportInput" class="bf-input" type="text" placeholder="Start typing airport name" value="${state.airportName}" />
          </div>
          ${renderCityDropdown(AIRPORTS, 'airportInput')}
        </div>
        ` : `
        <div class="bf-col">
          <label class="bf-label" for="airportInput">PICKUP AIRPORT</label>
          <div class="bf-input-wrap">
            <input id="airportInput" class="bf-input" type="text" placeholder="Start typing airport name" value="${state.airportName}" />
          </div>
          ${renderCityDropdown(AIRPORTS, 'airportInput')}
        </div>
        <div class="bf-col">
          <label class="bf-label" for="pickupInput">DROP ADDRESS</label>
          <div class="bf-input-wrap">
            <input id="pickupInput" class="bf-input" type="text" placeholder="Enter Drop Location" value="${state.pickupAddress}" />
          </div>
        </div>
        `}

        ${renderDateFieldHtml('pickupDateInput', 'PICK UP DATE', state.pickupDate)}
        ${renderTimeFieldHtml()}
      `;
    }

    wireDynamicFieldEvents();
  }

  function wireDynamicFieldEvents() {
    const bindDropdown = (inputId, stateKey) => {
      const input = document.getElementById(inputId);
      const dd = fieldsRow.querySelector(`[data-dropdown-for="${inputId}"]`);
      if (!input || !dd) return;

      input.addEventListener('focus', () => {
        document.querySelectorAll('.city-dropdown').forEach((d) => d.classList.remove('open'));
        dd.classList.add('open');
      });

      input.addEventListener('input', () => {
        state[stateKey] = input.value;
        const q = input.value.toLowerCase();
        dd.querySelectorAll('.city-option').forEach((opt) => {
          opt.style.display = opt.dataset.pick.toLowerCase().includes(q) ? 'flex' : 'none';
        });
        dd.classList.add('open');
      });

      dd.querySelectorAll('.city-option').forEach((opt) => {
        opt.addEventListener('mousedown', (e) => {
          e.preventDefault();
          input.value = opt.dataset.pick;
          state[stateKey] = opt.dataset.pick;
          if (inputId !== 'airportInput') saveRecentCity(opt.dataset.pick);
          dd.classList.remove('open');
        });
      });
    };

    if (state.tripType === 'airport') {
      bindDropdown('airportInput', 'airportName');
      const addrInput = document.getElementById('pickupInput');
      if (addrInput) addrInput.addEventListener('input', () => (state.pickupAddress = addrInput.value));
      const dirSelect = document.getElementById('airportDirSelect');
      if (dirSelect) {
        dirSelect.addEventListener('change', () => {
          state.airportDirection = dirSelect.value;
          renderBookingFields();
        });
      }
    } else {
      bindDropdown('pickupInput', 'fromCity');
      bindDropdown('stopInput', 'stopCity');
      bindDropdown('dropInput', 'toCity');
    }

    document.getElementById('btnAddStop')?.addEventListener('click', (e) => {
      e.preventDefault();
      if (state.tripType === 'oneWay') {
        setTripTab('roundTrip');
      } else {
        state.hasStop = true;
        renderBookingFields();
      }
    });

    document.getElementById('btnRemoveStop')?.addEventListener('click', (e) => {
      e.preventDefault();
      state.hasStop = false;
      state.stopCity = '';
      renderBookingFields();
    });

    const swapBtn = document.getElementById('swapCitiesBtn');
    if (swapBtn) {
      swapBtn.addEventListener('click', () => {
        const tmp = state.fromCity;
        state.fromCity = state.toCity;
        state.toCity = tmp;
        renderBookingFields();
      });
    }

    const pkgSel = document.getElementById('localPackageSelect');
    if (pkgSel) pkgSel.addEventListener('change', () => (state.localPackage = pkgSel.value));

    // Allow direct typing in Date & Time inputs as well as clicking the smooth popovers
    const parseTypedDate = (raw, key) => {
      const m = String(raw || '').trim().match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
      if (m) {
        const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
        if (!Number.isNaN(new Date(iso).getTime())) state[key] = iso;
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
        state[key] = raw.trim();
      }
    };
    document.getElementById('pickupDateInput_input')?.addEventListener('input', (e) => parseTypedDate(e.target.value, 'pickupDate'));
    document.getElementById('returnDateInput_input')?.addEventListener('input', (e) => parseTypedDate(e.target.value, 'returnDate'));
    document.getElementById('pickupTime_input')?.addEventListener('input', (e) => {
      if (e.target.value.trim()) state.pickupTime = e.target.value.trim();
    });

    // Wire Custom Smooth Calendar & Visual Time Popovers
    fieldsRow.querySelectorAll('[data-open-cal]').forEach((el) => {
      const openCal = (e) => {
        e.stopPropagation();
        const id = el.dataset.openCal;
        const pop = document.getElementById(`${id}_popover`);
        const isInput = el.tagName === 'INPUT';
        const wasOpen = pop.classList.contains('open');
        document.querySelectorAll('.city-dropdown, .picker-popover').forEach((p) => p.classList.remove('open'));
        if (isInput || !wasOpen) {
          buildCalendarPopover(id, id === 'returnDateInput' ? 'returnDate' : 'pickupDate', id === 'returnDateInput' ? state.pickupDate : todayIso);
          pop.classList.add('open');
        }
      };
      el.addEventListener(el.tagName === 'INPUT' ? 'focus' : 'click', openCal);
    });

    fieldsRow.querySelectorAll('[data-open-time]').forEach((el) => {
      const openTime = (e) => {
        e.stopPropagation();
        const pop = document.getElementById('pickupTime_popover');
        const isInput = el.tagName === 'INPUT';
        const wasOpen = pop.classList.contains('open');
        document.querySelectorAll('.city-dropdown, .picker-popover').forEach((p) => p.classList.remove('open'));
        if (isInput || !wasOpen) {
          buildTimePopover();
          pop.classList.add('open');
        }
      };
      el.addEventListener(el.tagName === 'INPUT' ? 'focus' : 'click', openTime);
    });
  }

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.bf-col')) {
      document.querySelectorAll('.city-dropdown, .picker-popover').forEach((d) => d.classList.remove('open'));
    }
  });

  const PLAN_HEADLINES = {
    oneWay: '<span class="text-yellow">ONE WAY</span> CABS<br/>FROM JUST ₹13.5/KM',
    roundTrip: '<span class="text-yellow">ROUND TRIP</span> CABS<br/>EXPLORE INDIA BY ROAD',
    local: '<span class="text-yellow">LOCAL</span> RENTALS<br/>CAB AT YOUR DISPOSAL',
    airport: '<span class="text-yellow">AIRPORT</span> TAXI<br/>ON-TIME TRANSFERS',
  };

  const HERO_TAB_CONTENT = {
    oneWay: {
      hasScene: false,
      eyebrow: "INDIA'S MOST TRUSTED CAB SERVICE",
      titleHtml: 'RELIABLE <span class="text-yellow">CAB RIDES</span><br/>ANYTIME, ANYWHERE',
      cuteLine: '',
      metricsHtml: '<span><strong>2,000+</strong> Cities</span><span class="hm-dot">•</span><span><strong>15 Lakh+</strong> Routes</span><span class="hm-dot">•</span><span><strong>5M+</strong> Happy Travellers</span>',
    },
    roundTrip: {
      hasScene: true,
      eyebrow: 'OUTSTATION ROUND TRIPS',
      titleHtml: 'ADVENTURE AWAITS<br/><span class="text-yellow">RIDE TOGETHER</span>',
      cuteLine: 'Zero rush, endless memories — travel together in comfort.',
      metricsHtml: '<span><strong>Spacious</strong> SUVs &amp; Tempo</span><span class="hm-dot">•</span><span><strong>Multi-City</strong> Stops</span><span class="hm-dot">•</span><span><strong>Transparent</strong> Billing</span>',
    },
    local: {
      hasScene: false,
      eyebrow: 'LOCAL HOURLY CABS',
      titleHtml: 'ANYWHERE IN<br/><span class="text-yellow">YOUR CITY</span>',
      cuteLine: 'Name any spot in town — your cab arrives right on time.',
      metricsHtml: '<span><strong>8 Hr / 80 Km</strong> &amp; 12 Hr</span><span class="hm-dot">•</span><span><strong>Multiple</strong> Stops</span><span class="hm-dot">•</span><span><strong>Verified</strong> Drivers</span>',
    },
    airport: {
      hasScene: true,
      eyebrow: 'AIRPORT PICKUP & DROP',
      titleHtml: 'NEVER MISS A<br/><span class="text-yellow">FLIGHT AGAIN</span>',
      cuteLine: 'On-time terminal pickups with live flight tracking.',
      metricsHtml: '<span><strong>100%</strong> On-Time</span><span class="hm-dot">•</span><span><strong>Live Flight</strong> Tracking</span><span class="hm-dot">•</span><span><strong>Zero</strong> Wait Stress</span>',
    },
  };

  function syncHeroPlanBackdrop(tripType) {
    const mode = HERO_TAB_CONTENT[tripType] ? tripType : 'oneWay';
    const cfg = HERO_TAB_CONTENT[mode];
    const heroEl = document.getElementById('heroSection');
    const eyebrowEl = document.getElementById('heroEyebrow');
    const titleEl = document.getElementById('heroTitle');
    const cuteEl = document.getElementById('heroCuteLine');
    const metricsEl = document.getElementById('heroTrustMetrics');
    if (!heroEl) return;

    heroEl.dataset.activeTrip = mode;
    heroEl.classList.toggle('hero-has-scene', Boolean(cfg.hasScene));

    document.querySelectorAll('.hero-scene-layer').forEach((layer) => {
      layer.classList.toggle('active', layer.dataset.scene === mode);
    });

    if (eyebrowEl) eyebrowEl.textContent = cfg.eyebrow;
    if (titleEl) titleEl.innerHTML = cfg.titleHtml;
    if (cuteEl) {
      if (cfg.cuteLine) {
        cuteEl.textContent = cfg.cuteLine;
        cuteEl.hidden = false;
      } else {
        cuteEl.textContent = '';
        cuteEl.hidden = true;
      }
    }
    if (metricsEl) metricsEl.innerHTML = cfg.metricsHtml;
  }

  function initCinemaSlideshow() {
    syncHeroPlanBackdrop(state.tripType || 'oneWay');
  }

  function setTripTab(tripType) {
    state.tripType = tripType;
    document.querySelectorAll('.trip-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.trip === tripType);
    });
    syncHeroPlanBackdrop(tripType);
    renderBookingFields();
  }

  document.querySelectorAll('.trip-tab').forEach((btn) => {
    btn.addEventListener('click', () => setTripTab(btn.dataset.trip));
  });

  // -------------------------------------------------------------------------
  // Search Cabs -> /select_cars View
  // -------------------------------------------------------------------------
  searchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    searchError.hidden = true;

    const fromVal = state.tripType === 'airport'
      ? (state.airportDirection === 'drop' ? state.pickupAddress : state.airportName)
      : state.fromCity;
    const toVal = state.tripType === 'airport'
      ? (state.airportDirection === 'drop' ? state.airportName : state.pickupAddress)
      : (state.tripType === 'local' ? state.localPackage : state.toCity);

    if (!fromVal.trim()) {
      searchError.textContent = 'Please select a valid pickup location.';
      searchError.hidden = false;
      return;
    }
    if ((state.tripType === 'oneWay' || state.tripType === 'roundTrip') && !toVal.trim()) {
      searchError.textContent = 'Please select a destination city.';
      searchError.hidden = false;
      return;
    }

    const btn = document.getElementById('exploreCabsBtn');
    btn.disabled = true;
    btn.innerHTML = '<span>SEARCHING...</span>';

    try {
      const resp = await fetch('/api/search-cabs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tripType: state.tripType,
          fromCity: fromVal,
          toCity: toVal,
          localPackage: state.localPackage,
          pickupDate: state.pickupDate,
          returnDate: state.returnDate,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not fetch cabs');

      state.quotes = data.quotes;
      renderSelectCarsView(fromVal, toVal);
      switchView('select-cars');
    } catch (err) {
      searchError.textContent = err.message;
      searchError.hidden = false;
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<span>EXPLORE CABS</span> <span class="btn-arrow">↗</span>';
    }
  });

  function renderSelectCarsView(fromVal, toVal) {
    const shortFrom = fromVal.split(',')[0].trim();
    const shortTo = toVal.split(',')[0].trim();

    document.getElementById('summaryRouteTitle').textContent =
      state.tripType === 'local' ? `${shortFrom} (${state.localPackage})` : `${shortFrom} - ${shortTo}`;
    document.getElementById('summaryTripType').textContent = tripTypeLabel(state.tripType);
    document.getElementById('summaryPickupDate').textContent = formatDateDisplay(state.pickupDate);
    document.getElementById('summaryPickupTime').textContent = state.pickupTime;

    const listEl = document.getElementById('vehicleCardsList');
    listEl.innerHTML = state.quotes.map((car) => {
      const fuelHtml = car.fuels.length > 1 ? `
        <div class="fuel-selector">
          <span class="fuel-selector-label">Select Fuel Type</span>
          <div class="fuel-radios">
            ${car.fuels.map((f, idx) => `
              <label class="fuel-radio-label">
                <input type="radio" name="fuel_${car.id}" value="${f}" ${idx === 0 ? 'checked' : ''} />
                <span>${f}</span>
              </label>
            `).join('')}
          </div>
        </div>
      ` : '';

      return `
        <article class="car-result-card" data-car-id="${car.id}">
          <div class="car-card-main">
            <div class="car-img-col">
              <img src="${car.image}" alt="${car.name}" />
            </div>

            <div class="car-info-col">
              <div class="car-title-row">
                <h3>${car.name}</h3>
                <span class="car-similar-tag">${car.badge}</span>
                <span class="car-rating-pill">${car.rating} <span>★</span></span>
              </div>
              <div class="car-seats-sub">${car.seats}</div>
              <div class="car-meta-line">👨‍✈️ Driver allowance included</div>
              <div class="car-meta-line">🛣️ <strong>${car.distanceKm} kms included</strong> | Post limit: ₹${car.postLimitRate}/km</div>
              ${fuelHtml}
              <button type="button" class="toggle-inclusions-btn" data-toggle-inc="${car.id}">
                Inclusions and Exclusions ⌄
              </button>
            </div>

            <div class="car-price-col">
              <div class="discount-line">
                <span class="discount-green">🏷️ ${car.discountPct}% OFF</span>
                <span class="mrp-strike">${formatINR(car.mrpFare)}</span>
              </div>
              <div class="final-price">${formatINR(car.baseFare)}</div>
              <div class="taxes-note">+ ${formatINR(car.taxes)} Charges and Taxes</div>
              <button type="button" class="btn-select-car" data-select-car="${car.id}">SELECT CAR</button>
            </div>
          </div>

          <div class="inclusions-drawer">
            <div class="inclusions-grid">
              ${car.inclusions.map((inc) => `<div class="inc-item"><span class="inc-check">✔</span> ${inc}</div>`).join('')}
            </div>
            ${car.exclusions.map((exc) => `<div class="exc-item"><span class="exc-cross">✕</span> ${exc}</div>`).join('')}
          </div>

          <div class="car-card-footer-strip">
            🧳 Cab with Luggage Carrier @ ₹${car.carrierFee}
          </div>
        </article>
      `;
    }).join('');

    // Wire expandable Inclusions & Exclusions
    listEl.querySelectorAll('[data-toggle-inc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const card = btn.closest('.car-result-card');
        card.classList.toggle('expanded');
        btn.textContent = card.classList.contains('expanded')
          ? 'Inclusions and Exclusions ⌃'
          : 'Inclusions and Exclusions ⌄';
      });
    });

    // Wire SELECT CAR
    listEl.querySelectorAll('[data-select-car]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const carId = btn.dataset.selectCar;
        const car = state.quotes.find((q) => q.id === carId);
        if (!car) return;
        const checkedFuel = listEl.querySelector(`input[name="fuel_${carId}"]:checked`);
        state.selectedCar = car;
        state.selectedFuel = checkedFuel ? checkedFuel.value : car.fuels[0];
        state.luggageCarrier = false;
        document.getElementById('chkLuggageCarrier').checked = false;
        document.getElementById('carrierPriceLabel').textContent = `+ ₹${car.carrierFee}`;
        renderCheckoutSummary();
        switchView('checkout');
      });
    });
  }

  document.getElementById('btnModifyBooking').addEventListener('click', () => switchView('home'));
  document.getElementById('btnBackToCars').addEventListener('click', () => switchView('select-cars'));

  // -------------------------------------------------------------------------
  // EXACT SARATH /booking CHECKOUT & RAZORPAY / BOOK-AT-ZERO FLOW
  // -------------------------------------------------------------------------
  function computeCheckoutTotals() {
    const car = state.selectedCar;
    if (!car) return { baseFare: 0, taxes: 0, carrierFee: 0, extraAddons: 0, instantDisc: 0, couponDisc: 0, grossTotal: 0, finalTotal: 0, payNow: 0, payDriver: 0 };
    const carrierFee = state.luggageCarrier ? car.carrierFee : 0;
    const extraAddons = state.extraAddonsTotal || 0;
    const grossTotal = car.baseFare + car.taxes + carrierFee + extraAddons;
    const instantDisc = state.paymentTier === 'BOOK_ZERO' ? 0 : 104;
    const couponDisc = state.couponDiscount || 0;
    const finalTotal = Math.max(1, grossTotal - instantDisc - couponDisc);

    let payNow = 0;
    if (state.paymentTier === 'PART_PAY') payNow = Math.round(finalTotal * 0.25);
    else if (state.paymentTier === 'FULL_PAY') payNow = finalTotal;
    const payDriver = Math.max(0, finalTotal - payNow);
    return { baseFare: car.baseFare, taxes: car.taxes, carrierFee, extraAddons, instantDisc, couponDisc, grossTotal, finalTotal, payNow, payDriver };
  }

  function renderCheckoutSummary() {
    const car = state.selectedCar;
    if (!car) return;

    const fromShort = (state.fromCity || 'Chennai').split(',')[0].trim();
    const toShort = (state.toCity || 'Tiruvannamalai').split(',')[0].trim();
    const routeText = state.tripType === 'roundTrip'
      ? `${fromShort} → ${toShort} → ${fromShort} <span>(Roundtrip)</span>`
      : state.tripType === 'local'
        ? `${fromShort} <span>(${state.localPackage})</span>`
        : state.tripType === 'airport'
          ? `${state.pickupAddress} → ${state.airportName} <span>(Airport)</span>`
          : `${fromShort} → ${toShort} <span>(One Way)</span>`;

    const revEl = document.getElementById('bkReviewSummary');
    if (revEl) {
      revEl.innerHTML = `
        <div class="bk-route-title">${routeText}</div>
        <div class="bk-summary-line">Car Type: <strong>${car.name}</strong> <span style="color:var(--text-muted);">(${car.badge})</span></div>
        <div class="bk-summary-line">Fuel Type: <strong>${state.selectedFuel}</strong></div>
        <div class="bk-summary-line">
          Pickup Date: <strong>${formatFriendlyDate(state.pickupDate)}, ${state.pickupTime}</strong>
          ${state.tripType === 'roundTrip' ? ` • Return Date: <strong>${formatFriendlyDate(state.returnDate)}</strong>` : ''}
          • Kms included: <strong>${car.distanceKm} kms</strong>
        </div>
      `;
    }

    const incEl = document.getElementById('bkInclusionsList');
    if (incEl) {
      const items = [
        [`${car.distanceKm} Km included`, `₹${car.postLimitRate}/km will apply beyond the included kms`],
        ['Toll, tax and charges', 'Toll and state tax charges are included'],
        ['Driver allowance', 'Driver food and stay charges are included'],
        ['Fuel charges included', 'Fuel cost for your trip is included in the fare'],
        ['GST included', '5% GST is included in the fare'],
        ['Waiting time up to 45 mins', 'Extra charges apply after 45 mins of waiting'],
      ];
      incEl.innerHTML = items.map(([t, s]) => `<div class="bk-inc-item"><span class="bk-chk">✓</span><div><strong>${t}</strong><small>${s}</small></div></div>`).join('');
    }

    const tot = computeCheckoutTotals();
    const discBar = document.getElementById('bkInstantDiscountBar');
    if (discBar) {
      discBar.hidden = state.paymentTier === 'BOOK_ZERO';
      discBar.textContent = `✓ ₹${tot.instantDisc + tot.couponDisc} total discount applied`;
    }

    const zeroSub = document.getElementById('payZeroSub');
    if (zeroSub) zeroSub.textContent = `Pay ${formatINR(tot.grossTotal - tot.couponDisc)} Later`;
    const partMrp = document.getElementById('payPartMrp');
    const partNow = document.getElementById('payPartNow');
    if (partMrp) partMrp.textContent = formatINR(Math.round(tot.grossTotal * 0.25));
    if (partNow) partNow.textContent = formatINR(Math.round(Math.max(1, tot.grossTotal - 104 - tot.couponDisc) * 0.25));
    const fullMrp = document.getElementById('payFullMrp');
    const fullNow = document.getElementById('payFullNow');
    if (fullMrp) fullMrp.textContent = formatINR(tot.grossTotal);
    if (fullNow) fullNow.textContent = formatINR(Math.max(1, tot.grossTotal - 104 - tot.couponDisc));

    document.getElementById('checkoutSummaryBody').innerHTML = `
      <div class="summary-row"><span>Base Fare</span><strong>${formatINR(tot.baseFare)}</strong></div>
      <div class="summary-row"><span>Driver Allowance &amp; GST</span><strong>${formatINR(tot.taxes)}</strong></div>
      ${tot.carrierFee ? `<div class="summary-row"><span>Luggage Carrier</span><strong>${formatINR(tot.carrierFee)}</strong></div>` : ''}
      ${tot.extraAddons ? `<div class="summary-row"><span>Journey Add-ons</span><strong>${formatINR(tot.extraAddons)}</strong></div>` : ''}
      ${tot.instantDisc ? `<div class="summary-row" style="color:#007e7d;"><span>Instant Discount</span><strong>- ${formatINR(tot.instantDisc)}</strong></div>` : ''}
      ${tot.couponDisc ? `<div class="summary-row" style="color:#007e7d;"><span>Coupon (${state.appliedCoupon})</span><strong>- ${formatINR(tot.couponDisc)}</strong></div>` : ''}
      <div class="summary-row total"><span>Total Fare</span><span>${formatINR(tot.finalTotal)}</span></div>
      ${state.paymentTier === 'PART_PAY' ? `
        <div class="bk-pay-split">
          <div><small>Pay now (25%)</small><br/><strong>${formatINR(tot.payNow)}</strong></div>
          <div style="text-align:right;"><small>Pay to driver</small><br/><strong>${formatINR(tot.payDriver)}</strong></div>
        </div>` : ''}
    `;
  }

  // Toggle buttons on /booking page
  document.getElementById('btnToggleAltEmail')?.addEventListener('click', (e) => {
    const w = document.getElementById('altEmailWrap');
    w.hidden = !w.hidden;
    e.target.textContent = w.hidden ? '+ Alternate email' : '− Alternate email';
  });
  document.getElementById('btnToggleGst')?.addEventListener('click', (e) => {
    const w = document.getElementById('gstFieldsWrap');
    w.hidden = !w.hidden;
    e.target.textContent = w.hidden ? '+ Add GST' : '− Add GST';
  });
  document.getElementById('btnToggleExclusions')?.addEventListener('click', () => {
    const b = document.getElementById('bkExclusionsBody');
    b.hidden = !b.hidden;
  });
  document.getElementById('btnToggleTerms')?.addEventListener('click', () => {
    const b = document.getElementById('bkTermsBody');
    b.hidden = !b.hidden;
  });
  document.getElementById('btnToggleFareBreakup')?.addEventListener('click', () => {
    const b = document.getElementById('checkoutSummaryBody');
    b.hidden = !b.hidden;
  });

  document.getElementById('chkLuggageCarrier')?.addEventListener('change', (e) => {
    state.luggageCarrier = e.target.checked;
    renderCheckoutSummary();
  });

  document.querySelectorAll('.bk-extra-addon').forEach((chk) => {
    chk.addEventListener('change', () => {
      let sum = 0;
      document.querySelectorAll('.bk-extra-addon:checked').forEach((c) => {
        sum += Number(c.dataset.addonPrice || 0);
      });
      state.extraAddonsTotal = sum;
      renderCheckoutSummary();
    });
  });

  document.querySelectorAll('.bk-pay-option').forEach((opt) => {
    opt.addEventListener('click', () => {
      document.querySelectorAll('.bk-pay-option').forEach((o) => o.classList.remove('active'));
      opt.classList.add('active');
      state.paymentTier = opt.dataset.payTier;
      const rad = opt.querySelector('input[type="radio"]');
      if (rad) rad.checked = true;
      renderCheckoutSummary();
    });
  });

  document.getElementById('btnApplyCoupon')?.addEventListener('click', async () => {
    const code = (document.getElementById('bkCouponInput').value || '').trim().toUpperCase();
    const msg = document.getElementById('bkCouponMsg');
    msg.hidden = true;
    if (!code) return;
    const tot = computeCheckoutTotals();
    try {
      const resp = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotal: tot.grossTotal }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.valid) throw new Error(data.message || 'Invalid coupon');
      state.appliedCoupon = data.code;
      state.couponDiscount = data.discount;
      msg.style.color = '#1cb24a';
      msg.textContent = `✓ Coupon ${data.code} applied (- ₹${data.discount})`;
      msg.hidden = false;
      renderCheckoutSummary();
    } catch (err) {
      state.appliedCoupon = '';
      state.couponDiscount = 0;
      msg.style.color = '#dc3545';
      msg.textContent = err.message;
      msg.hidden = false;
      renderCheckoutSummary();
    }
  });

  document.getElementById('checkoutForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('checkoutError');
    errEl.hidden = true;

    const customerName = document.getElementById('custName').value.trim();
    const customerPhone = document.getElementById('custPhone').value.trim();
    const customerEmail = document.getElementById('custEmail').value.trim();
    const pickupAddress = document.getElementById('custPickupAddr').value.trim();
    const paymentMode = state.paymentTier === 'BOOK_ZERO' ? 'PAY_LATER' : 'RAZORPAY';

    if (!customerName || !customerPhone || !customerEmail || !pickupAddress) {
      errEl.textContent = 'Please fill in Full Name, Mobile No., Email ID, and Pickup Location.';
      errEl.hidden = false;
      return;
    }

    const btn = document.getElementById('btnConfirmBooking');
    btn.disabled = true;
    btn.textContent = 'PROCESSING...';

    try {
      const fromVal = state.tripType === 'airport'
        ? (state.airportDirection === 'drop' ? state.pickupAddress : state.airportName)
        : state.fromCity;
      const toVal = state.tripType === 'airport'
        ? (state.airportDirection === 'drop' ? state.airportName : state.pickupAddress)
        : (state.tripType === 'local' ? state.localPackage : state.toCity);

      const resp = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tripType: state.tripType,
          fromCity: fromVal,
          toCity: toVal,
          pickupDate: state.pickupDate,
          returnDate: state.returnDate,
          pickupTime: state.pickupTime,
          localPackage: state.localPackage,
          airportDirection: state.airportDirection,
          carId: state.selectedCar.id,
          fuelType: state.selectedFuel,
          luggageCarrier: state.luggageCarrier,
          couponCode: state.appliedCoupon,
          customerName,
          customerEmail,
          customerPhone,
          pickupAddress,
          paymentMode,
        }),
      });
      const booking = await resp.json();
      if (!resp.ok) throw new Error(booking.error || 'Booking failed');

      if (paymentMode === 'RAZORPAY') {
        await launchRazorpayFlow(booking, { customerName, customerEmail, customerPhone });
      } else {
        showConfirmation(booking, { customerName, customerPhone, pickupAddress });
      }
    } catch (err) {
      errEl.textContent = err.message;
      errEl.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'PROCEED';
    }
  });

  async function launchRazorpayFlow(booking, customer) {
    // If live Razorpay Checkout SDK & key are available, open real Razorpay Checkout
    if (window.Razorpay && booking.razorpayKeyId && booking.razorpayOrder?.mode === 'live') {
      return new Promise((resolve) => {
        const rzp = new window.Razorpay({
          key: booking.razorpayKeyId,
          amount: booking.totalFare * 100,
          currency: 'INR',
          name: 'Sarath Cabs',
          description: `Cab Booking ${booking.bookingCode} (${booking.carName})`,
          order_id: booking.razorpayOrder.id,
          prefill: {
            name: customer.customerName,
            email: customer.customerEmail,
            contact: customer.customerPhone,
          },
          theme: { color: '#20a8d9' },
          handler: async (response) => {
            const vResp = await fetch('/api/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                bookingCode: booking.bookingCode,
                ...response,
              }),
            });
            const vData = await vResp.json();
            booking.paymentStatus = vData.paymentStatus || 'PAID';
            showConfirmation(booking, {
              customerName: customer.customerName,
              customerPhone: customer.customerPhone,
              pickupAddress: document.getElementById('custPickupAddr').value.trim(),
            });
            resolve();
          },
        });
        rzp.open();
      });
    }

    // Graceful sandbox/demo verification when offline or keys not set
    const vResp = await fetch('/api/razorpay/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookingCode: booking.bookingCode,
        razorpay_order_id: booking.razorpayOrder?.id || 'order_demo_local',
        razorpay_payment_id: 'pay_demo_' + Date.now(),
        razorpay_signature: 'demo_sig',
      }),
    });
    const vData = await vResp.json();
    booking.paymentStatus = vData.paymentStatus || 'PAID_DEMO';
    showConfirmation(booking, {
      customerName: customer.customerName,
      customerPhone: customer.customerPhone,
      pickupAddress: document.getElementById('custPickupAddr').value.trim(),
    });
  }

  function showConfirmation(booking, extra) {
    document.getElementById('confirmationDetails').innerHTML = `
      <div><strong>Booking ID:</strong> ${booking.bookingCode}</div>
      <div><strong>Status:</strong> ${booking.paymentStatus}</div>
      <div><strong>Vehicle:</strong> ${booking.carName} (${booking.fuelType})</div>
      <div><strong>Total Fare:</strong> ${formatINR(booking.totalFare)}</div>
      <div><strong>Passenger:</strong> ${extra.customerName}</div>
      <div><strong>Phone:</strong> ${extra.customerPhone}</div>
      <div><strong>Pickup Date:</strong> ${formatDateDisplay(state.pickupDate)} at ${state.pickupTime}</div>
      <div><strong>Pickup Address:</strong> ${extra.pickupAddress}</div>
    `;
    switchView('confirmation');
  }

  // -------------------------------------------------------------------------
  // Contact Form -> /api/inquiries
  // -------------------------------------------------------------------------
  document.getElementById('contactForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fb = document.getElementById('contactFeedback');
    fb.hidden = true;
    try {
      const resp = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: document.getElementById('inqName').value.trim(),
          email: document.getElementById('inqEmail').value.trim(),
          phone: document.getElementById('inqPhone').value.trim(),
          topic: document.getElementById('inqTopic').value,
          message: document.getElementById('inqMessage').value.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Submission failed');
      fb.style.color = '#1cb24a';
      fb.textContent = data.message;
      fb.hidden = false;
      e.target.reset();
    } catch (err) {
      fb.style.color = '#dc3545';
      fb.textContent = err.message;
      fb.hidden = false;
    }
  });

  // -------------------------------------------------------------------------
  // Modals (Detail, Legal, App Download, 24x7 Expert, Login / Lookup)
  // -------------------------------------------------------------------------
  const MODAL_CONTENT = {
    'promo-zero': {
      title: 'Book Now at Zero Cost',
      body: '<p>Reserve your outstation or airport cab with <strong>₹0 advance payment</strong>. Pay the driver directly at the end of your trip or pay online via Razorpay anytime before pickup.</p>',
    },
    'promo-chardham': {
      title: 'Exclusive Chardham & Temple Cab Packages',
      body: '<p>Curated multi-day pilgrimage cab packages for Chardham, Tirupati, Rameswaram, Shirdi &amp; Varanasi with hill-certified chauffeurs and transparent per-day billing.</p>',
    },
    'promo-cancel': {
      title: 'Free Cancellations up to 1 Hour Before Pickup',
      body: '<p>Plans changed? Cancel up to 60 minutes before your scheduled pickup time for a <strong>100% instant refund</strong> with zero cancellation fees.</p>',
    },
    'service-roundtrip': {
      title: 'Roundtrip Outstation Cabs',
      body: '<p>Ideal for family holidays and weekend road trips. Enjoy doorstep pickup, multiple sightseeing stops, and experienced highway chauffeurs across 2000+ Indian cities.</p>',
    },
    'service-oneway': {
      title: 'One-Way Intercity Drops',
      body: '<p>Pay only for the distance you travel across 15 Lakh+ one-way routes. Zero return-fare charges with all-inclusive state tax &amp; toll options.</p>',
    },
    'service-local': {
      title: 'Local Hourly Car Rentals',
      body: '<p>Keep a dedicated AC cab at your disposal for 4 hrs/40 km, 8 hrs/80 km, or 12 hrs/120 km. Perfect for business meetings, shopping, and city tours.</p>',
    },
    'service-airport': {
      title: 'Reliable Airport Transfers',
      body: '<p>Punctual pickups and drops across 40+ Indian airports with real-time flight tracking and courteous meet-and-greet chauffeurs.</p>',
    },
    'gallery-hatchback': {
      title: 'Wagon R / Swift — AC Hatchback',
      body: '<p>Compact, fuel-efficient 4-seater AC cabs available in CNG, EV, and Diesel options. Great for solo travelers and couples with 2 medium bags.</p>',
    },
    'gallery-sedan': {
      title: 'Dzire / Etios — AC Sedan',
      body: '<p>India’s favourite highway sedan with generous boot space (3 bags), comfortable rear legroom, and chilled dual-zone AC.</p>',
    },
    'gallery-suv': {
      title: 'Ertiga & Toyota Innova Crysta (6+1)',
      body: '<p>Spacious 6-7 seater highway cruisers ideal for families, hill stations, and group luggage with optional roof carrier.</p>',
    },
    'gallery-interior': {
      title: '25-Point Sanitized Cabin Interiors',
      body: '<p>Every Sarath cab is deep-cleaned before dispatch and stocked with fresh seat covers, AC vents, and sealed mineral water.</p>',
    },
    'legal-privacy': {
      title: 'Privacy Policy',
      body: '<p>Sarath Cabs respects your privacy under India’s DPDP Act. Your phone number, email, and pickup address are used solely to dispatch your chauffeur, send trip alerts, and generate GST invoices. We never sell personal data to third parties.</p>',
    },
    'legal-terms': {
      title: 'Terms & Conditions',
      body: '<p>Distance is calculated from pickup to drop location. Extra kilometers beyond the selected package are billed transparently at the displayed per-km rate. Night driving allowance (10 PM – 6 AM) is disclosed upfront on the fare card.</p>',
    },
    'legal-refund': {
      title: 'Cancellation & Refund Policy',
      body: '<p>Cancellations made more than 1 hour before scheduled pickup are eligible for a 100% refund to the original Razorpay payment source within 3–5 business days.</p>',
    },
    'download-app': {
      title: 'Download the Sarath Mobile App',
      body: '<p>Book outstation &amp; airport cabs in 30 seconds, track your chauffeur live on GPS, and access app-exclusive ₹250 off coupons on Android &amp; iOS.</p><p><strong>Rated 4.8 ★ across 25,000+ reviews on Google Play &amp; App Store.</strong></p>',
    },
    'blog': {
      title: 'Sarath Travel Blog — Road Trips Across India',
      body: '<p>Explore curated highway itineraries, hidden food stops, and weekend getaway guides across India:</p><ul><li><strong>Bangalore to Coorg &amp; Mysore</strong> — Best coffee estate stops &amp; ghat viewpoints</li><li><strong>Chennai to Pondicherry ECR</strong> — Coastal cafes, Mahabalipuram &amp; French Quarter</li><li><strong>Mumbai to Lonavala &amp; Mahabaleshwar</strong> — Monsoon waterfall drives</li><li><strong>Delhi to Jaipur &amp; Agra</strong> — Golden Triangle heritage road trip guide</li></ul>',
    },
  };

  function closeAllModals() {
    modalBackdrop.hidden = true;
    detailModal.hidden = true;
    expertModal.hidden = true;
    loginModal.hidden = true;
  }

  function openDetailModal(key) {
    const item = MODAL_CONTENT[key];
    if (!item) return;
    detailModalBody.innerHTML = `<h2 class="modal-heading-cyan">${item.title}</h2>${item.body}`;
    modalBackdrop.hidden = false;
    detailModal.hidden = false;
  }

  document.querySelectorAll('[data-modal]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('button[data-preset]')) return;
      e.preventDefault();
      openDetailModal(el.dataset.modal);
    });
  });

  // Official Sarath Travel Blog Engine (Complete 70-Page / 699-Post Catalog + Exact WordPress Pagination)
  const BLOG_POSTS = Array.isArray(window.SAVAARI_BLOG_CATALOG) && window.SAVAARI_BLOG_CATALOG.length
    ? window.SAVAARI_BLOG_CATALOG
    : [];

  let activeBlogCat = 'all';
  let activeBlogPage = 1;
  const BLOG_PER_PAGE = 9;

  const FOCAL_POSITIONS = ['center 45%', 'left 38%', 'right 42%', 'center 28%', 'center 62%'];

  function buildInfographicHtml(p, cardIdx = 0) {
    const bType = p.bannerType || (p.infographic ? 'infographic' : 'photo');
    if (bType === 'none') {
      return '';
    }
    if (bType === 'editorial') {
      return `
        <div class="svb-editorial-banner">
          <img src="${p.plainImg || '/assets/service-roundtrip.jpg'}" alt="${p.title}" loading="lazy" />
          <div class="svb-editorial-overlay">
            <div class="svb-editorial-top">
              <span class="svb-ed-tag">${p.badge || 'SARATH FEATURE'}</span>
              <span class="svb-ed-brand">SARATH</span>
            </div>
            <div class="svb-editorial-headline">${p.title}</div>
          </div>
        </div>
        <div class="svb-ed-foot">INDIA'S PREMIER CHAUFFEUR DRIVEN CABS · WWW.SARATH.IN</div>`;
    }
    if (bType !== 'infographic') {
      const imgUrl = p.plainImg || '/assets/service-roundtrip.jpg';
      return `<img src="${imgUrl}" alt="${p.title}" class="svb-plain-photo" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='/assets/service-roundtrip.jpg';" />`;
    }
    return `
      <div class="svb-infographic">
        <div class="svb-info-photos">
          <img src="${p.photoLeft || '/assets/service-roundtrip.jpg'}" alt="${p.fromShort || 'Origin'} Highway" class="svb-photo-left" loading="lazy" />
          <img src="${p.photoRight || '/assets/promo-chardham.jpg'}" alt="${p.toShort || 'Destination'} Landmark" class="svb-photo-right" loading="lazy" />
          <span class="svb-photo-divider"></span>
          <span class="svb-mini-badge">SARATH</span>
        </div>
        <div class="svb-route-ribbon">${p.routeBanner || `${(p.fromShort || 'CITY').toUpperCase()} TO ${(p.toShort || 'DESTINATION').toUpperCase()}`}</div>
        <div class="svb-metrics-strip">
          <div class="svb-metric-item">
            <span class="svb-metric-icon">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/></svg>
            </span>
            <span class="svb-metric-lbl">Distance</span>
            <span class="svb-metric-val">${p.distance || '220 km'}</span>
          </div>
          <div class="svb-metric-item">
            <span class="svb-metric-icon">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M6 4h12M6 9h12M9 4c4 0 6 2 6 5s-2 5-6 5h-3l8 6"/></svg>
            </span>
            <span class="svb-metric-lbl">Starting from</span>
            <span class="svb-metric-val">${p.fare || '₹2900'}</span>
          </div>
          <div class="svb-metric-item">
            <span class="svb-metric-icon">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            </span>
            <span class="svb-metric-lbl">Road Quality</span>
            <span class="svb-metric-stars">${p.stars || '★★★★☆'}</span>
          </div>
          <div class="svb-metric-item">
            <span class="svb-metric-icon">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            </span>
            <span class="svb-metric-lbl">Best Time</span>
            <span class="svb-metric-val">${p.bestTime || 'Oct - Mar'}</span>
          </div>
        </div>
        <div class="svb-promo-band">
          <img src="/assets/car-suv.jpg" alt="SUV Cab" class="svb-promo-car" loading="lazy" />
          <div class="svb-promo-center">
            <span>Reliable &amp; safe cabs</span>
            <button type="button" class="svb-promo-pill" data-book-blog="${p.id}">20% DISCOUNT - BOOK NOW</button>
          </div>
          <img src="/assets/car-sedan.jpg" alt="Sedan Cab" class="svb-promo-car" loading="lazy" />
        </div>
        <div class="svb-url-bar">www.sarath.in</div>
      </div>`;
  }

  function bookCabFromBlogPost(post) {
    if (!post) return;
    state.fromCity = post.from;
    state.toCity = post.to;
    setTripTab('oneWay');
    switchView('home');
    setTimeout(() => {
      document.getElementById('bookingWidget')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  }

  function openBlogArticle(postId) {
    const p = BLOG_POSTS.find((x) => x.id === postId);
    const gridView = document.getElementById('svbGridView');
    const artView = document.getElementById('svbArticleView');
    if (!p || !gridView || !artView) return;

    gridView.hidden = true;
    artView.hidden = false;
    artView.innerHTML = `
      <button type="button" class="svb-back-posts" id="svbBackToAllPosts">← Back to All Travel Posts</button>
      <h1 class="svb-art-title">${p.title}</h1>
      <div class="svb-art-byline">by <strong>${p.author}</strong> | Posted on ${p.date}</div>
      <p class="svb-art-p">${p.excerpt}</p>

      <h2 class="svb-art-h2">Quick Facts — ${p.fromShort} to ${p.toShort} by Road</h2>
      <table class="svb-facts-table">
        <thead><tr><th>Detail</th><th>Information</th></tr></thead>
        <tbody>
          <tr><td><strong>Distance by Road</strong></td><td>${p.distance}</td></tr>
          <tr><td><strong>Total Time Taken</strong></td><td>${p.duration}</td></tr>
          <tr><td><strong>Primary Highway Route</strong></td><td>${p.highway}</td></tr>
          <tr><td><strong>Alternate Route</strong></td><td>${p.altHighway}</td></tr>
          <tr><td><strong>Best Time to Travel</strong></td><td>${p.bestTime}</td></tr>
          <tr><td><strong>Approx. Sarath Cab Fare</strong></td><td>Starting from ${p.fare} (All-inclusive transparent billing)</td></tr>
          <tr><td><strong>Recommended Highway Pit Stops</strong></td><td>${p.pitStops}</td></tr>
        </tbody>
      </table>

      <div class="svb-book-cta-row">
        <button type="button" class="svb-book-cta-btn" data-book-article="${p.id}">Book Cab Service in ${p.fromShort}</button>
      </div>

      <div class="svb-thumb-trigger" data-book-article="${p.id}" style="margin:18px 0 22px;">
        ${p.bannerType === 'photo' && p.plainImg
          ? `<img src="${p.plainImg}" alt="${p.title}" class="svb-plain-photo" style="height:320px;" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='/assets/service-roundtrip.jpg';" />`
          : buildInfographicHtml({ ...p, bannerType: 'infographic', photoLeft: p.photoLeft || '/assets/service-roundtrip.jpg', photoRight: p.photoRight || '/assets/promo-chardham.jpg' })}
      </div>

      <div class="svb-toc-box">
        <h4>Table of Contents</h4>
        <ol>
          <li>Why travel from ${p.fromShort} to ${p.toShort} by chauffeur-driven car?</li>
          <li>Top highway routes from ${p.fromShort} to ${p.toShort} (${p.highway})</li>
          <li>Best time to take a road trip &amp; seasonal weather guide</li>
          <li>Popular highway dhabas, filter coffee &amp; family pit stops</li>
          <li>Cab vs Train vs Flight comparison for ${p.fromShort} to ${p.toShort}</li>
          <li>Top sightseeing attractions in ${p.toShort}</li>
          <li>Frequently Asked Questions (FAQs)</li>
        </ol>
      </div>

      <h2 class="svb-art-h2">Why Travel from ${p.fromShort} to ${p.toShort} with Sarath Cabs?</h2>
      <p class="svb-art-p">
        When you book a chauffeur-driven Sarath AC cab from ${p.fromShort} to ${p.toShort}, you get complete doorstep pickup flexibility, sanitized Hatchbacks, Sedans, and Toyota Innova Crystas, zero surge pricing, and expert highway chauffeurs who know the cleanest food courts and scenic detours along ${p.highway}.
      </p>

      <h2 class="svb-art-h2">Cab vs Train vs Flight Comparison</h2>
      <table class="svb-facts-table">
        <thead><tr><th>Mode</th><th>Door-to-Door Time</th><th>Flexibility &amp; Stops</th><th>Comfort for Families</th></tr></thead>
        <tbody>
          <tr><td><strong>Sarath Chauffeur Cab</strong></td><td>${p.duration}</td><td>Unlimited custom stops &amp; detours</td><td>Private sanitized AC cab + luggage space</td></tr>
          <tr><td><strong>Train</strong></td><td>Fixed schedule + station transfers</td><td>No pit stops</td><td>Subject to waitlist &amp; berth availability</td></tr>
          <tr><td><strong>Flight</strong></td><td>Airport check-in + cab transfers</td><td>Strict baggage caps</td><td>Higher last-minute fares</td></tr>
        </tbody>
      </table>

      <div class="svb-book-cta-row">
        <button type="button" class="svb-book-cta-btn" data-book-article="${p.id}">Explore ${p.fromShort} to ${p.toShort} Cabs Now →</button>
      </div>

      <div class="svb-tags-row">
        <span class="svb-tag-pill">India</span>
        <span class="svb-tag-pill">Road Trip Guide</span>
        <span class="svb-tag-pill">${p.fromShort} to ${p.toShort} Road Trip</span>
        <span class="svb-tag-pill">Sarath Car Rentals</span>
      </div>
    `;

    artView.querySelector('#svbBackToAllPosts')?.addEventListener('click', () => {
      artView.hidden = true;
      gridView.hidden = false;
      document.getElementById('view-blog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    artView.querySelectorAll('[data-book-article], [data-book-blog]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        bookCabFromBlogPost(p);
      });
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderBlogSidebarRecent() {
    const recEl = document.getElementById('svbRecentList');
    if (!recEl) return;
    recEl.innerHTML = BLOG_POSTS.slice(0, 5).map((p) => `
      <li>
        <button type="button" class="svb-recent-link" data-recent-post="${p.id}">${p.title}</button>
      </li>
    `).join('');
    recEl.querySelectorAll('[data-recent-post]').forEach((btn) => {
      btn.addEventListener('click', () => openBlogArticle(btn.dataset.recentPost));
    });
  }

  function renderBlogGrid() {
    const grid = document.getElementById('blogArticlesGrid');
    const gridView = document.getElementById('svbGridView');
    const artView = document.getElementById('svbArticleView');
    const pagEl = document.getElementById('svbPagination');
    const filterBar = document.getElementById('svbActiveFilterBar');
    if (!grid) return;

    if (gridView) gridView.hidden = false;
    if (artView) artView.hidden = true;

    const q = (document.getElementById('blogSearchInput')?.value || '').trim().toLowerCase();
    const filtered = BLOG_POSTS.filter((p) => {
      const catOk = activeBlogCat === 'all'
        || p.cat === activeBlogCat
        || (Array.isArray(p.cats) && p.cats.includes(activeBlogCat));
      const qOk = !q || p.title.toLowerCase().includes(q) || p.excerpt.toLowerCase().includes(q) || String(p.routeBanner || '').toLowerCase().includes(q);
      return catOk && qOk;
    });

    if (filterBar) {
      const catNames = {
        'travel-guide': 'Category: Travel Guide',
        'road-trip-guide': 'Category: Road Trip Guide',
        'offbeat': 'Category: Offbeat',
        'hill-stations': 'Category: Hill Stations',
      };
      if (activeBlogCat !== 'all' || q) {
        const parts = [];
        if (activeBlogCat !== 'all') parts.push(catNames[activeBlogCat] || activeBlogCat);
        if (q) parts.push(`Search: "${q}"`);
        filterBar.innerHTML = `<span>Showing ${filtered.length} post(s) for <strong>${parts.join(' · ')}</strong></span><button type="button" class="svb-filter-clear" id="svbClearFilters">Show All Posts</button>`;
        filterBar.hidden = false;
        filterBar.querySelector('#svbClearFilters')?.addEventListener('click', () => {
          activeBlogCat = 'all';
          activeBlogPage = 1;
          const inp = document.getElementById('blogSearchInput');
          if (inp) inp.value = '';
          document.querySelectorAll('[data-svb-cat]').forEach((b) => b.classList.remove('active'));
          renderBlogGrid();
        });
      } else {
        filterBar.hidden = true;
      }
    }

    const totalPages = Math.max(1, Math.ceil(filtered.length / BLOG_PER_PAGE));
    if (activeBlogPage > totalPages) activeBlogPage = 1;
    const startIdx = (activeBlogPage - 1) * BLOG_PER_PAGE;
    const pageItems = filtered.slice(startIdx, startIdx + BLOG_PER_PAGE);

    grid.innerHTML = pageItems.length
      ? pageItems.map((p, idx) => {
          const thumbHtml = buildInfographicHtml(p, idx);
          return `
        <article class="svb-post-card">
          ${thumbHtml ? `<div class="svb-thumb-trigger" data-open-post="${p.id}">${thumbHtml}</div>` : ''}
          <div class="svb-card-body">
            <span class="svb-card-date">${p.date}</span>
            <h2 class="svb-card-title" data-open-post="${p.id}">${p.title}</h2>
            <p class="svb-card-excerpt" data-open-post="${p.id}">${p.excerpt}</p>
          </div>
        </article>`;
        }).join('')
      : '<div style="grid-column:1/-1;background:#fff;padding:28px;text-align:center;">No travel articles matched your search.</div>';

    grid.querySelectorAll('[data-book-blog]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const post = BLOG_POSTS.find((x) => x.id === btn.dataset.bookBlog);
        bookCabFromBlogPost(post);
      });
    });

    grid.querySelectorAll('[data-open-post]').forEach((el) => {
      el.addEventListener('click', () => openBlogArticle(el.dataset.openPost));
    });

    if (pagEl) {
      if (totalPages <= 1) {
        pagEl.innerHTML = '';
      } else {
        // Small Taxi-Yellow Arrow Buttons + Compact 1..70 Page Tiles
        const cur = activeBlogPage;
        const tokens = [];
        if (cur > 1) {
          tokens.push(`<button type="button" class="svb-yellow-arrow prev" data-svb-page="${cur - 1}" title="Previous Page (Page ${cur - 1})" aria-label="Previous Page"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg></button>`);
        }
        const pagesToShow = new Set([1, totalPages]);
        for (let m = cur - 1; m <= cur + 1; m++) {
          if (m >= 1 && m <= totalPages) pagesToShow.add(m);
        }
        const sorted = Array.from(pagesToShow).sort((a, b) => a - b);
        let prevNum = 0;
        for (const num of sorted) {
          if (prevNum && num - prevNum > 1) {
            tokens.push(`<button type="button" class="svb-page-dots-btn" data-jump-prompt="1" title="Jump to any page (1 - ${totalPages})">…</button>`);
          }
          tokens.push(`<button type="button" class="svb-page-btn ${num === cur ? 'active' : ''}" data-svb-page="${num}" ${num === cur ? 'aria-current="page"' : ''}>${num}</button>`);
          prevNum = num;
        }
        if (cur < totalPages) {
          tokens.push(`<button type="button" class="svb-yellow-arrow next" data-svb-page="${cur + 1}" title="Next Page (Page ${cur + 1})" aria-label="Next Page"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg></button>`);
        }
        pagEl.innerHTML = tokens.join('');
      }

      const switchCardsOnly = (nextPage) => {
        activeBlogPage = nextPage;
        renderBlogGrid();
        grid.classList.remove('is-switching');
        void grid.offsetWidth;
        grid.classList.add('is-switching');
        const primaryTop = document.getElementById('svbPrimary');
        if (primaryTop) {
          const y = primaryTop.getBoundingClientRect().top + window.scrollY - 68;
          window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
        }
      };

      pagEl.querySelectorAll('[data-svb-page]').forEach((btn) => {
        btn.addEventListener('click', () => {
          switchCardsOnly(Number(btn.dataset.svbPage) || 1);
        });
      });

      pagEl.querySelectorAll('[data-jump-prompt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = prompt(`Jump to Blog Page (1 to ${totalPages}):`, String(Math.min(totalPages, activeBlogPage + 5)));
          const n = Number(val);
          if (Number.isFinite(n) && n >= 1 && n <= totalPages) {
            switchCardsOnly(Math.round(n));
          }
        });
      });
    }

    renderBlogSidebarRecent();
  }

  document.querySelectorAll('[data-svb-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.svbCat;
      activeBlogCat = activeBlogCat === cat ? 'all' : cat;
      activeBlogPage = 1;
      document.querySelectorAll('[data-svb-cat]').forEach((b) => b.classList.toggle('active', b.dataset.svbCat === activeBlogCat));
      renderBlogGrid();
    });
  });

  document.getElementById('svbResetHome')?.addEventListener('click', () => {
    activeBlogCat = 'all';
    activeBlogPage = 1;
    const inp = document.getElementById('blogSearchInput');
    if (inp) inp.value = '';
    document.querySelectorAll('[data-svb-cat]').forEach((b) => b.classList.remove('active'));
    renderBlogGrid();
  });

  document.getElementById('svbSearchForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    activeBlogPage = 1;
    renderBlogGrid();
  });

  document.getElementById('blogSearchInput')?.addEventListener('input', () => {
    activeBlogPage = 1;
    renderBlogGrid();
  });

  function openBlogPage(e) {
    if (e) e.preventDefault();
    closeDrawer();
    activeBlogCat = 'all';
    activeBlogPage = 1;
    renderBlogGrid();
    switchView('blog');
  }

  document.getElementById('btnDownloadApp').addEventListener('click', () => switchView('mobile-app'));

  document.getElementById('appSmsLinkForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const phone = document.getElementById('appSmsPhone').value.trim();
    const fb = document.getElementById('appSmsFeedback');
    fb.hidden = true;
    if (phone.replace(/\D/g, '').length !== 10) {
      fb.style.color = '#ff8a8a';
      fb.textContent = 'Please enter a valid 10-digit mobile number.';
      fb.hidden = false;
      return;
    }
    await fetch('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'App Download User', email: 'app@sarath.in', phone, topic: 'Mobile App Download Link', message: 'Requested Android/iOS app link' }),
    });
    fb.style.color = '#86efac';
    fb.textContent = `App download link request logged for +91 ${phone}!`;
    fb.hidden = false;
    e.target.reset();
  });

  document.getElementById('corpPartnerForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fb = document.getElementById('corpFeedback');
    fb.hidden = true;
    try {
      const resp = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: document.getElementById('corpName').value.trim(),
          email: document.getElementById('corpEmail').value.trim(),
          phone: document.getElementById('corpPhone').value.trim(),
          topic: document.getElementById('corpType').value,
          message: 'Corporate / Travel Agent onboarding request',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Submission failed');
      fb.style.color = '#1cb24a';
      fb.textContent = 'Partner request submitted! Our B2B desk will contact you shortly.';
      fb.hidden = false;
      e.target.reset();
    } catch (err) {
      fb.style.color = '#dc3545';
      fb.textContent = err.message;
      fb.hidden = false;
    }
  });
  document.getElementById('btnBlog')?.addEventListener('click', openBlogPage);
  document.getElementById('drawerBlogLink')?.addEventListener('click', openBlogPage);
  document.getElementById('footerBlogIcon')?.addEventListener('click', openBlogPage);
  document.getElementById('expertCallbackForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const phone = document.getElementById('expertCbPhone').value.trim();
    const msg = document.getElementById('expertCbMsg');
    msg.hidden = true;
    if (phone.replace(/\D/g, '').length !== 10) {
      msg.style.color = '#dc3545';
      msg.textContent = 'Enter a valid 10-digit mobile number.';
      msg.hidden = false;
      return;
    }
    await fetch('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Callback Request', email: 'callback@sarath.in', phone, topic: '24x7 Travel Concierge Callback', message: 'Requested 2-minute callback from Travel Expert modal' }),
    });
    msg.style.color = '#1cb24a';
    msg.textContent = `Callback scheduled for +91 ${phone}. Our travel specialist will call you in 2 minutes.`;
    msg.hidden = false;
    e.target.reset();
  });

  document.getElementById('btnOpenExpert').addEventListener('click', () => {
    modalBackdrop.hidden = false;
    expertModal.hidden = false;
  });

  function openLoginModal() {
    closeDrawer();
    modalBackdrop.hidden = false;
    loginModal.hidden = false;
  }
  document.getElementById('btnLogin').addEventListener('click', openLoginModal);
  document.getElementById('drawerLoginBtn').addEventListener('click', openLoginModal);

  document.querySelectorAll('[data-close-modal]').forEach((btn) => btn.addEventListener('click', closeAllModals));
  modalBackdrop.addEventListener('click', closeAllModals);

  // Legacy lookup form guard (replaced by Sarath OTP login)
  document.getElementById('lookupBookingForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = document.getElementById('lookupQuery').value.trim();
    const resBox = document.getElementById('lookupResults');
    resBox.innerHTML = '<p>Searching...</p>';
    const param = q.toUpperCase().startsWith('SFR') ? `code=${encodeURIComponent(q.toUpperCase())}` : `phone=${encodeURIComponent(q)}`;
    try {
      const resp = await fetch(`/api/bookings?${param}`);
      const data = await resp.json();
      if (!data.bookings || !data.bookings.length) {
        resBox.innerHTML = '<p>No bookings found for that number or Booking ID.</p>';
        return;
      }
      resBox.innerHTML = data.bookings.map((b) => `
        <div class="lookup-item">
          <strong>${b.booking_code}</strong> · ${b.car_name} (${b.payment_status})<br/>
          ${b.from_city}${b.to_city ? ' → ' + b.to_city : ''} · ${formatDateDisplay(b.pickup_date)} · <strong>${formatINR(b.total_fare)}</strong>
        </div>
      `).join('');
    } catch {
      resBox.innerHTML = '<p>Unable to load bookings right now.</p>';
    }
  });

  // Load config & initial render
  fetch('/api/config').then((r) => r.json()).then((cfg) => {
    state.razorpayKeyId = cfg.razorpayKeyId || '';
  }).catch(() => {});

  // -------------------------------------------------------------------------
  // SARATH MOBILE + OTP CUSTOMER AUTH & SUPER ADMIN CONTROLLER
  // -------------------------------------------------------------------------
  let adminToken = sessionStorage.getItem('safarri_admin_token') || '';
  let customerToken = localStorage.getItem('safarri_customer_token') || '';
  let customerPhone = localStorage.getItem('safarri_customer_phone') || '';
  let pendingOtpPhone = '';
  let pendingOtpCountry = '+91';
  let adminCache = null;

  function showLoginStep(stepName, titleText) {
    document.querySelectorAll('.login-step').forEach((s) => {
      s.classList.toggle('active', s.id === `loginStep-${stepName}`);
    });
    const titleEl = document.getElementById('loginModalTitle');
    if (titleEl && titleText) titleEl.textContent = titleText;
  }

  function updateHeaderAdminState() {
    const btn = document.getElementById('btnLogin');
    if (!btn) return;
    if (adminToken) {
      btn.title = 'Super Admin Console';
      btn.classList.add('is-logged-in');
    } else if (customerToken && customerPhone) {
      btn.title = `Signed in: +91 ${customerPhone}`;
      btn.classList.add('is-logged-in');
    } else {
      btn.title = 'Login / Account';
      btn.classList.remove('is-logged-in');
    }
  }

  async function loadCustomerAccountInModal() {
    const listEl = document.getElementById('customerBookingsList');
    const phoneEl = document.getElementById('accountPhoneLabel');
    if (phoneEl) phoneEl.textContent = `+91 ${customerPhone}`;
    if (listEl) listEl.innerHTML = '<p>Loading your bookings...</p>';
    try {
      const resp = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${customerToken}` },
      });
      if (!resp.ok) {
        customerToken = '';
        customerPhone = '';
        localStorage.removeItem('safarri_customer_token');
        localStorage.removeItem('safarri_customer_phone');
        // About Us 3-Tab Switcher (About Us | Journey | Leadership Team)
  document.querySelectorAll('[data-about-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.aboutTab;
      document.querySelectorAll('[data-about-tab]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.about-tab-panel').forEach((p) => {
        p.hidden = p.id !== `aboutPanel-${t}`;
      });
    });
  });

  // Careers Role Filter
  document.querySelectorAll('[data-career-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.careerCat;
      document.querySelectorAll('[data-career-cat]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('#careersGrid [data-role-cat]').forEach((card) => {
        card.style.display = cat === 'all' || card.dataset.roleCat === cat ? '' : 'none';
      });
    });
  });

  updateHeaderAdminState();
        showLoginStep('phone', 'Enter your mobile number to proceed');
        return;
      }
      const data = await resp.json();
      if (!data.bookings || !data.bookings.length) {
        listEl.innerHTML = '<p style="font-size:13px;color:#6c757d;">No cab bookings yet. Search and book your first ride!</p>';
        return;
      }
      listEl.innerHTML = data.bookings.map((b) => `
        <div class="lookup-item">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong>${b.booking_code} · ${b.car_name}</strong>
            <span style="font-size:11.5px;font-weight:700;color:${b.payment_status === 'CANCELLED' ? '#dc3545' : '#1cb24a'};">${b.payment_status}</span>
          </div>
          <div>${b.from_city}${b.to_city ? ' → ' + b.to_city : ''} · ${formatDateDisplay(b.pickup_date)} · <strong>${formatINR(b.total_fare)}</strong></div>
          ${b.payment_status !== 'CANCELLED' && b.payment_status !== 'COMPLETED'
            ? `<div style="margin-top:6px;"><button type="button" class="sv-text-link" style="color:#dc3545;font-size:12px;" data-cancel-booking="${b.booking_code}">Cancel Booking (Free Cancellation)</button></div>`
            : ''}
        </div>
      `).join('');

      listEl.querySelectorAll('[data-cancel-booking]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const code = btn.dataset.cancelBooking;
          btn.textContent = 'Cancelling...';
          const resp = await fetch(`/api/bookings/${encodeURIComponent(code)}/cancel`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${customerToken}` },
          });
          if (resp.ok) loadCustomerAccountInModal();
        });
      });
    } catch {
      if (listEl) listEl.innerHTML = '<p>Could not load bookings.</p>';
    }
  }

  // Override Login button
  const btnLoginEl = document.getElementById('btnLogin');
  const newBtnLogin = btnLoginEl.cloneNode(true);
  btnLoginEl.parentNode.replaceChild(newBtnLogin, btnLoginEl);
  newBtnLogin.addEventListener('click', () => {
    if (adminToken) {
      loadAdminDashboard();
      switchView('admin');
      return;
    }
    openLoginModal();
    if (customerToken && customerPhone) {
      showLoginStep('account', 'My Sarath Cabs Account');
      loadCustomerAccountInModal();
    } else {
      showLoginStep('phone', 'Enter your mobile number to proceed');
    }
  });

  // Switch between Customer OTP and Super Admin inside Login modal
  document.getElementById('btnSwitchToAdmin')?.addEventListener('click', () => {
    showLoginStep('admin', 'Super Admin Sign In');
    const idInp = document.getElementById('adminEmailInput');
    if (idInp) idInp.value = 'sarath';
    const errEl = document.getElementById('adminLoginError');
    if (errEl) errEl.hidden = true;
    const pwdInp = document.getElementById('adminPassInput');
    if (pwdInp) {
      pwdInp.value = '';
      setTimeout(() => pwdInp.focus(), 40);
    }
  });
  document.getElementById('btnBackToCustomerOtp')?.addEventListener('click', () => {
    showLoginStep('phone', 'Enter your mobile number to proceed');
  });
  document.getElementById('btnChangePhone')?.addEventListener('click', () => {
    showLoginStep('phone', 'Enter your mobile number to proceed');
  });

  // Step 1: Send OTP
  async function requestOtpForPending(phone, countryCode) {
    const errEl = document.getElementById('otpPhoneError');
    if (errEl) errEl.hidden = true;
    const btn = document.getElementById('btnSendOtp');
    if (btn) { btn.disabled = true; btn.textContent = 'SENDING OTP...'; }

    try {
      const resp = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, countryCode }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to send OTP');

      pendingOtpPhone = data.phone;
      pendingOtpCountry = data.countryCode || '+91';
      document.getElementById('otpTargetPhone').textContent = `${pendingOtpCountry} ${pendingOtpPhone}`;
      document.getElementById('loginOtpInput').value = '';
      document.getElementById('otpVerifyError').hidden = true;

      const demoBanner = document.getElementById('demoOtpBanner');
      if (demoBanner) {
        demoBanner.hidden = true;
      }
      showLoginStep('otp', 'Verify OTP to Login');
    } catch (err) {
      if (errEl) { errEl.textContent = err.message; errEl.hidden = false; }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'CONTINUE'; }
    }
  }

  document.getElementById('otpSendForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const phone = document.getElementById('loginPhoneInput').value.trim();
    const cc = document.getElementById('loginCountryCode').value;
    requestOtpForPending(phone, cc);
  });

  document.getElementById('btnResendOtp')?.addEventListener('click', () => {
    if (pendingOtpPhone) requestOtpForPending(pendingOtpPhone, pendingOtpCountry);
  });

  // Step 2: Verify OTP
  document.getElementById('otpVerifyForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('otpVerifyError');
    errEl.hidden = true;
    const otp = document.getElementById('loginOtpInput').value.trim();
    const btn = document.getElementById('btnVerifyOtp');
    btn.disabled = true;
    btn.textContent = 'VERIFYING...';

    try {
      const resp = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: pendingOtpPhone, countryCode: pendingOtpCountry, otp }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Invalid OTP');

      customerToken = data.token;
      customerPhone = data.user.phone;
      localStorage.setItem('safarri_customer_token', customerToken);
      localStorage.setItem('safarri_customer_phone', customerPhone);
      const custPhoneField = document.getElementById('custPhone');
      if (custPhoneField && !custPhoneField.value) custPhoneField.value = customerPhone;
      // About Us 3-Tab Switcher (About Us | Journey | Leadership Team)
  document.querySelectorAll('[data-about-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.aboutTab;
      document.querySelectorAll('[data-about-tab]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.about-tab-panel').forEach((p) => {
        p.hidden = p.id !== `aboutPanel-${t}`;
      });
    });
  });

  // Careers Role Filter
  document.querySelectorAll('[data-career-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.careerCat;
      document.querySelectorAll('[data-career-cat]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('#careersGrid [data-role-cat]').forEach((card) => {
        card.style.display = cat === 'all' || card.dataset.roleCat === cat ? '' : 'none';
      });
    });
  });

  updateHeaderAdminState();
      closeAllModals();
      switchView('home');
    } catch (err) {
      errEl.textContent = err.message;
      errEl.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'VERIFY & LOGIN';
    }
  });

  document.getElementById('btnCustomerLogout')?.addEventListener('click', () => {
    customerToken = '';
    customerPhone = '';
    localStorage.removeItem('safarri_customer_token');
    localStorage.removeItem('safarri_customer_phone');
    // About Us 3-Tab Switcher (About Us | Journey | Leadership Team)
  document.querySelectorAll('[data-about-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.aboutTab;
      document.querySelectorAll('[data-about-tab]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.about-tab-panel').forEach((p) => {
        p.hidden = p.id !== `aboutPanel-${t}`;
      });
    });
  });

  // Careers Role Filter
  document.querySelectorAll('[data-career-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.careerCat;
      document.querySelectorAll('[data-career-cat]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('#careersGrid [data-role-cat]').forEach((card) => {
        card.style.display = cat === 'all' || card.dataset.roleCat === cat ? '' : 'none';
      });
    });
  });

  updateHeaderAdminState();
    showLoginStep('phone', 'Enter your mobile number to proceed');
  });

  // Single Google-Style Animated Password Eye Toggle (Closed -> Click to Open -> Click to Close)
  document.getElementById('toggleAdminPwd')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const inp = document.getElementById('adminPassInput');
    if (!inp) return;
    const revealing = inp.type === 'password';
    inp.type = revealing ? 'text' : 'password';
    btn.classList.toggle('is-open', revealing);
    btn.setAttribute('aria-label', revealing ? 'Hide password' : 'Show password');
    btn.title = revealing ? 'Hide password' : 'Show password';
  });

  // Super Admin Login Submit
  document.getElementById('superAdminLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('adminLoginError');
    errEl.hidden = true;
    const email = document.getElementById('adminEmailInput').value.trim();
    const password = document.getElementById('adminPassInput').value;
    const btn = document.getElementById('btnSuperAdminSubmit');
    btn.disabled = true;
    btn.textContent = 'SIGNING IN...';

    try {
      const resp = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Login failed');
      adminToken = data.token;
      sessionStorage.setItem('safarri_admin_token', adminToken);
      // About Us 3-Tab Switcher (About Us | Journey | Leadership Team)
  document.querySelectorAll('[data-about-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.aboutTab;
      document.querySelectorAll('[data-about-tab]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.about-tab-panel').forEach((p) => {
        p.hidden = p.id !== `aboutPanel-${t}`;
      });
    });
  });

  // Careers Role Filter
  document.querySelectorAll('[data-career-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.careerCat;
      document.querySelectorAll('[data-career-cat]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('#careersGrid [data-role-cat]').forEach((card) => {
        card.style.display = cat === 'all' || card.dataset.roleCat === cat ? '' : 'none';
      });
    });
  });

  updateHeaderAdminState();
      closeAllModals();
      await loadAdminDashboard();
      switchView('admin');
    } catch (err) {
      errEl.textContent = err.message;
      errEl.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'SIGN IN AS SUPER ADMIN';
    }
  });

  // Admin Dashboard Left-Sidebar Tabs & Quick Jump Cards
  const ADMIN_PAGE_META = {
    analytics: ['Dashboard Overview', 'Click any card or left menu item to inspect full lists'],
    bookings: ['Order ID & Bookings', 'See how many customers placed orders, exact date & time, and assign drivers'],
    payments: ['Payment Records', 'See how many customers paid online or chose Pay Later, with full amounts'],
    fleet: ['Cars & Booked Vehicles', 'See how many cars are booked per model, edit ₹/km fares, or add new cars'],
    customers: ['Customer Details', 'Complete list of customers, orders placed per customer, and inquiries'],
    locations: ['Service Locations', 'Add or remove cities and airport terminals for website search'],
    coupons: ['Promo Coupons', 'Create and manage checkout discount codes'],
  };

  function activateAdminTab(tabName) {
    document.querySelectorAll('.admin-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.adminTab === tabName);
    });
    document.querySelectorAll('.admin-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `adminPanel-${tabName}`);
    });
    const meta = ADMIN_PAGE_META[tabName] || ADMIN_PAGE_META.analytics;
    const hEl = document.getElementById('saActiveHeading');
    const sEl = document.getElementById('saActiveSub');
    if (hEl) hEl.textContent = meta[0];
    if (sEl) sEl.textContent = meta[1];
  }

  document.querySelectorAll('.admin-tab').forEach((tab) => {
    tab.addEventListener('click', () => activateAdminTab(tab.dataset.adminTab));
  });

  document.querySelectorAll('[data-jump-admin]').forEach((btn) => {
    btn.addEventListener('click', () => activateAdminTab(btn.dataset.jumpAdmin));
  });

  function formatExactDateTime(iso) {
    if (!iso) return { dateStr: '-', timeStr: '-' };
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return { dateStr: String(iso), timeStr: '' };
    return {
      dateStr: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      timeStr: d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }),
    };
  }

  const FRIENDLY_STATUS = {
    CONFIRMED_PAY_LATER: 'Confirmed · Pay Later',
    PAID: 'Paid Online',
    PAID_DEMO: 'Paid Online',
    DRIVER_ASSIGNED: 'Driver Assigned',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
  };

  const TRIP_MODE_LABELS = {
    oneWay: 'One Way',
    roundTrip: 'Round Trip',
    local: 'Local Hourly',
    airport: 'Airport Transfer',
  };

  function formatStatusBadge(st) {
    const s = String(st || 'CONFIRMED_PAY_LATER');
    const lbl = FRIENDLY_STATUS[s] || s.replace(/_/g, ' ');
    if (s === 'COMPLETED' || s === 'PAID' || s === 'PAID_DEMO') return `<span class="sa-badge sa-badge-green">${lbl}</span>`;
    if (s === 'DRIVER_ASSIGNED') return `<span class="sa-badge sa-badge-dark">${lbl}</span>`;
    if (s === 'CANCELLED') return `<span class="sa-badge sa-badge-red">${lbl}</span>`;
    return `<span class="sa-badge sa-badge-yellow">${lbl}</span>`;
  }

  let activePaymentFilter = 'all';
  document.querySelectorAll('[data-pay-filter]').forEach((pill) => {
    pill.addEventListener('click', () => {
      activePaymentFilter = pill.dataset.payFilter || 'all';
      document.querySelectorAll('[data-pay-filter]').forEach((p) => p.classList.toggle('active', p === pill));
      if (adminCache && Array.isArray(adminCache.bookings)) {
        renderAdminPayments(adminCache.bookings);
      }
    });
  });

  function isPaidOnlineBooking(b) {
    const st = String(b.payment_status || '');
    const mode = String(b.payment_mode || '').toUpperCase();
    return st === 'PAID' || st === 'PAID_DEMO' || Boolean(b.razorpay_payment_id) || (mode.includes('RAZORPAY') && st !== 'CANCELLED' && st !== 'CONFIRMED_PAY_LATER');
  }

  function renderAdminPayments(bookings) {
    const pBody = document.getElementById('adminPaymentsBody');
    const activeOrders = (bookings || []).filter((b) => b.payment_status !== 'CANCELLED');
    const paidOrders = activeOrders.filter(isPaidOnlineBooking);
    const payLaterOrders = activeOrders.filter((b) => !isPaidOnlineBooking(b));
    const paidAmt = paidOrders.reduce((s, b) => s + Number(b.total_fare || 0), 0);
    const totalAmt = activeOrders.reduce((s, b) => s + Number(b.total_fare || 0), 0);

    const elPaidCnt = document.getElementById('payStatPaidCount');
    if (elPaidCnt) elPaidCnt.textContent = paidOrders.length;
    const elLaterCnt = document.getElementById('payStatPayLaterCount');
    if (elLaterCnt) elLaterCnt.textContent = payLaterOrders.length;
    const elOnlineAmt = document.getElementById('payStatOnlineAmt');
    if (elOnlineAmt) elOnlineAmt.textContent = formatINR(paidAmt);
    const elTotalAmt = document.getElementById('payStatTotalAmt');
    if (elTotalAmt) elTotalAmt.textContent = formatINR(totalAmt);

    if (!pBody) return;
    const list = (bookings || []).filter((b) => {
      if (activePaymentFilter === 'paid') return isPaidOnlineBooking(b);
      if (activePaymentFilter === 'pay_later') return !isPaidOnlineBooking(b) && b.payment_status !== 'CANCELLED';
      return true;
    });

    pBody.innerHTML = list.length
      ? list.map((b) => {
          const ts = formatExactDateTime(b.created_at);
          const paidOnline = isPaidOnlineBooking(b);
          const methodBadge = paidOnline
            ? '<span class="sa-badge sa-badge-green">Razorpay Online</span>'
            : '<span class="sa-badge sa-badge-yellow">Pay Later / Cash</span>';
          const refId = b.razorpay_payment_id || b.razorpay_order_id || 'Pay to Driver';
          const payBadge = b.payment_status === 'CANCELLED'
            ? '<span class="sa-badge sa-badge-red">Cancelled</span>'
            : (paidOnline
                ? '<span class="sa-badge sa-badge-green">Paid ✓</span>'
                : '<span class="sa-badge sa-badge-yellow">Pay on Trip</span>');
          return `
          <tr>
            <td><strong>${b.booking_code}</strong></td>
            <td><strong>${b.customer_name}</strong><br/><small style="color:#6b7280;">${b.customer_phone}</small></td>
            <td><strong>${formatINR(b.total_fare)}</strong></td>
            <td>${methodBadge}</td>
            <td><code style="font-size:11.5px;color:#4b5563;">${refId}</code></td>
            <td><small><strong>${ts.dateStr}</strong> · ${ts.timeStr}</small></td>
            <td>${payBadge}</td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="7" style="text-align:center;color:#6b7280;padding:22px;">No payment records match this filter.</td></tr>';
  }
  // Clean 1-Step Assign Driver Modal Controller (Zero browser prompt() popups!)
  let activeOrderFilter = 'all';
  const assignDriverModal = document.getElementById('assignDriverModal');
  const assignDriverForm = document.getElementById('assignDriverForm');

  function openAssignDriverModal(bookingCode) {
    if (!assignDriverModal) return;
    document.getElementById('assignDriverBookingCode').value = bookingCode;
    const lbl = document.getElementById('assignDriverOrderLabel');
    if (lbl) lbl.textContent = bookingCode;
    document.getElementById('assignDriverName').value = '';
    document.getElementById('assignDriverPhone').value = '';
    document.getElementById('assignCabNumber').value = '';
    assignDriverModal.hidden = false;
    setTimeout(() => document.getElementById('assignDriverName')?.focus(), 60);
  }

  function closeAssignDriverModal() {
    if (assignDriverModal) assignDriverModal.hidden = true;
  }

  document.getElementById('closeAssignDriverBtn')?.addEventListener('click', closeAssignDriverModal);
  document.getElementById('cancelAssignDriverBtn')?.addEventListener('click', closeAssignDriverModal);
  assignDriverModal?.addEventListener('click', (e) => {
    if (e.target === assignDriverModal) closeAssignDriverModal();
  });

  assignDriverForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('assignDriverBookingCode').value;
    const driverName = document.getElementById('assignDriverName').value.trim();
    const driverPhone = document.getElementById('assignDriverPhone').value.trim();
    const cabNumber = document.getElementById('assignCabNumber').value.trim().toUpperCase();
    if (!code || !driverName || !driverPhone || !cabNumber) return;
    const btn = document.getElementById('submitAssignDriverBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Assigning...'; }
    try {
      await fetch(`/api/admin/bookings/${encodeURIComponent(code)}/assign-driver`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ driverName, driverPhone, cabNumber }),
      });
      closeAssignDriverModal();
      loadAdminDashboard();
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Assign & Send WhatsApp'; }
    }
  });

  document.querySelectorAll('[data-order-filter]').forEach((pill) => {
    pill.addEventListener('click', () => {
      activeOrderFilter = pill.dataset.orderFilter || 'all';
      document.querySelectorAll('[data-order-filter]').forEach((p) => p.classList.toggle('active', p === pill));
      if (adminCache && Array.isArray(adminCache.bookings)) {
        const searchVal = document.getElementById('adminBookingSearch')?.value || '';
        renderFullAdminBookings(adminCache.bookings, searchVal);
      }
    });
  });

  function renderFullAdminBookings(bookings, filterText = '') {
    const bBody = document.getElementById('adminBookingsBody');
    if (!bBody) return;
    const q = String(filterText || '').trim().toLowerCase();
    const list = bookings.filter((b) => {
      if (activeOrderFilter === 'pending_driver') {
        if (b.driver_name || b.payment_status === 'CANCELLED' || b.payment_status === 'COMPLETED') return false;
      } else if (activeOrderFilter !== 'all' && b.payment_status !== activeOrderFilter) {
        return false;
      }
      if (!q) return true;
      return [b.booking_code, b.customer_name, b.customer_phone, b.from_city, b.to_city, b.car_name]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });

    const statusChoices = [
      ['CONFIRMED_PAY_LATER', 'Confirmed · Pay Later'],
      ['PAID', 'Paid Online'],
      ['DRIVER_ASSIGNED', 'Driver Assigned'],
      ['COMPLETED', 'Completed'],
      ['CANCELLED', 'Cancelled'],
    ];

    bBody.innerHTML = list.length
      ? list.map((b) => {
          const ts = formatExactDateTime(b.created_at);
          const curStatus = b.payment_status === 'PAID_DEMO' ? 'PAID' : b.payment_status;
          const modeLabel = TRIP_MODE_LABELS[b.trip_type] || 'One Way';
          return `
          <tr>
            <td><strong>${b.booking_code}</strong><br/><small style="color:#6b7280;">${modeLabel}</small></td>
            <td>
              <div class="sa-time-box">
                <strong>${ts.dateStr}</strong>
                <small>${ts.timeStr}</small>
              </div>
            </td>
            <td><strong>${b.customer_name}</strong><br/><small style="color:#6b7280;">${b.customer_phone}</small></td>
            <td>${b.from_city}${b.to_city ? ' → ' + b.to_city : ''}<br/><small style="color:#6b7280;">Pickup: ${formatDateDisplay(b.pickup_date)} · ${b.pickup_time}</small></td>
            <td><strong>${b.car_name}</strong><br/><small style="color:#6b7280;">${b.distance_km} km</small></td>
            <td><strong>${formatINR(b.total_fare)}</strong></td>
            <td>
              ${b.driver_name
                ? `<small><strong>${b.driver_name}</strong><br/>${b.cab_number} · ${b.driver_phone}</small>`
                : `<button type="button" class="sa-btn-yellow sa-btn-sm" data-assign-driver="${b.booking_code}">+ Assign Driver</button>`}
            </td>
            <td>
              <select class="admin-status-select" data-status-code="${b.booking_code}">
                ${statusChoices.map(([val, text]) =>
                  `<option value="${val}" ${curStatus === val ? 'selected' : ''}>${text}</option>`
                ).join('')}
              </select>
            </td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="8" style="text-align:center;color:#6b7280;padding:24px;">No orders match this filter.</td></tr>';

    bBody.querySelectorAll('[data-assign-driver]').forEach((btn) => {
      btn.addEventListener('click', () => openAssignDriverModal(btn.dataset.assignDriver));
    });

    bBody.querySelectorAll('[data-status-code]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const code = sel.dataset.statusCode;
        await fetch(`/api/admin/bookings/${encodeURIComponent(code)}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify({ status: sel.value }),
        });
        loadAdminDashboard();
      });
    });
  }

  document.getElementById('adminBookingSearch')?.addEventListener('input', (e) => {
    if (adminCache && Array.isArray(adminCache.bookings)) {
      renderFullAdminBookings(adminCache.bookings, e.target.value);
    }
  });

  async function loadAdminDashboard() {
    if (!adminToken) return;
    try {
      const resp = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (resp.status === 401) {
        adminToken = '';
        sessionStorage.removeItem('safarri_admin_token');
        updateHeaderAdminState();
        switchView('home');
        return;
      }
      const data = await resp.json();
      adminCache = data;
      pollWaStatus();

      const bookingsList = data.bookings || [];
      const activeBookings = bookingsList.filter((b) => b.payment_status !== 'CANCELLED');
      const paidOnlineCount = activeBookings.filter(isPaidOnlineBooking).length;

      // Build unified unique Customer Directory (OTP users + booking customers)
      const custMap = new Map();
      for (const u of (data.users || [])) {
        const key = String(u.phone || '').replace(/\D/g, '').slice(-10) || `uid-${u.id}`;
        custMap.set(key, {
          name: u.name || 'Verified Customer',
          phone: `${u.country_code || '+91'} ${u.phone}`,
          email: u.email || '-',
          ordersCount: 0,
          totalSpent: 0,
          lastAt: u.last_login_at || u.created_at,
        });
      }
      for (const b of bookingsList) {
        const key = String(b.customer_phone || '').replace(/\D/g, '').slice(-10) || `bk-${b.id}`;
        const prev = custMap.get(key) || {
          name: b.customer_name || 'Customer',
          phone: b.customer_phone || '-',
          email: b.customer_email || '-',
          ordersCount: 0,
          totalSpent: 0,
          lastAt: b.created_at,
        };
        if (b.customer_name && (prev.name === 'Verified Customer' || !prev.name)) prev.name = b.customer_name;
        if (b.customer_email && prev.email === '-') prev.email = b.customer_email;
        prev.ordersCount += 1;
        if (b.payment_status !== 'CANCELLED') prev.totalSpent += Number(b.total_fare || 0);
        if (b.created_at && (!prev.lastAt || new Date(b.created_at) > new Date(prev.lastAt))) prev.lastAt = b.created_at;
        custMap.set(key, prev);
      }
      const unifiedCustomers = Array.from(custMap.values());

      // Top 4 Right-Side Cards + Left Sidebar Counts
      document.getElementById('kpiBookings').textContent = data.kpis.totalBookings;
      const bSub = document.getElementById('kpiBookingsSub');
      if (bSub) bSub.textContent = `${activeBookings.length} active · ${bookingsList.length} total orders`;

      document.getElementById('kpiRevenue').textContent = formatINR(data.kpis.totalRevenue);
      const pSub = document.getElementById('kpiPaymentsSub');
      if (pSub) pSub.textContent = `${paidOnlineCount} paid online · ${activeBookings.length - paidOnlineCount} pay later`;

      document.getElementById('kpiFleet').textContent = `${activeBookings.length} Booked`;
      const cBookedSub = document.getElementById('kpiCarsBookedSub');
      if (cBookedSub) cBookedSub.textContent = `Across ${data.kpis.fleetCount} active car models`;

      const uEl = document.getElementById('kpiUsers');
      if (uEl) uEl.textContent = unifiedCustomers.length;
      const custSub = document.getElementById('kpiCustomersSub');
      if (custSub) custSub.textContent = `${(data.users || []).length} OTP logins · ${(data.inquiries || []).length} inquiries`;

      const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
      setTxt('tabCntOrders', bookingsList.length);
      setTxt('ordersInlineTotal', bookingsList.length);
      setTxt('tabCntPayments', activeBookings.length);
      setTxt('tabCntCars', activeBookings.length);
      setTxt('bookedCarsTotalBadge', activeBookings.length);
      setTxt('tabCntCustomers', unifiedCustomers.length);
      setTxt('customersInlineTotal', unifiedCustomers.length);
      setTxt('tabCntLocs', data.kpis.locationsCount || (data.locations || []).length);
      setTxt('locationsInlineTotal', data.kpis.locationsCount || (data.locations || []).length);

      if (data.analytics) renderAdminCharts(data.analytics);

      // Page 2: Order ID List
      const searchVal = document.getElementById('adminBookingSearch')?.value || '';
      renderFullAdminBookings(bookingsList, searchVal);

      // Page 3: Payment Records List
      renderAdminPayments(bookingsList);

      // Page 4: Cars (Times Booked & Revenue per Car + Fare Edit Controls)
      const fBody = document.getElementById('adminFleetBody');
      if (fBody && Array.isArray(data.fleet)) {
        fBody.innerHTML = data.fleet.map((car) => {
          const carOrders = activeBookings.filter((b) => b.car_id === car.id || String(b.car_name || '').toLowerCase() === String(car.name || '').toLowerCase());
          const carRev = carOrders.reduce((s, b) => s + Number(b.total_fare || 0), 0);
          const bookedBadge = carOrders.length > 0
            ? `<span class="sa-badge sa-badge-yellow">${carOrders.length} Booked</span>`
            : `<span class="sa-badge" style="background:#f3f4f6;color:#6b7280;">0 Booked</span>`;
          return `
          <tr>
            <td><img src="${car.image || '/assets/car-sedan.jpg'}" alt="${car.name}" class="sa-car-thumb" /></td>
            <td><strong>${car.name}</strong><br/><small style="color:#6b7280;">${car.seats}</small></td>
            <td>${bookedBadge}</td>
            <td><strong>${formatINR(carRev)}</strong></td>
            <td><input type="number" step="0.25" class="admin-num-input" id="rate_${car.id}" value="${car.ratePerKm}" /></td>
            <td><input type="number" step="1" class="admin-num-input" id="disc_${car.id}" value="${car.discountPct}" /></td>
            <td>
              <button type="button" class="sa-btn-yellow sa-btn-sm" data-save-fleet="${car.id}">Save</button>
              <button type="button" class="btn-danger-sm" data-del-fleet="${car.id}">Delete</button>
            </td>
          </tr>
        `;
        }).join('');

        fBody.querySelectorAll('[data-del-fleet]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = btn.dataset.delFleet;
            if (!confirm('Remove this car from fleet?')) return;
            await fetch(`/api/admin/fleet/${encodeURIComponent(id)}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${adminToken}` },
            });
            loadAdminDashboard();
          });
        });

        fBody.querySelectorAll('[data-save-fleet]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = btn.dataset.saveFleet;
            const ratePerKm = Number(document.getElementById(`rate_${id}`).value);
            const discountPct = Number(document.getElementById(`disc_${id}`).value);
            btn.textContent = 'Saving...';
            await fetch(`/api/admin/fleet/${encodeURIComponent(id)}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
              body: JSON.stringify({ ratePerKm, discountPct }),
            });
            btn.textContent = 'Saved ✓';
            setTimeout(() => (btn.textContent = 'Save Fare'), 1500);
          });
        });
      }

      // Managed Locations & Airports Table
      const locBody = document.getElementById('adminLocationsBody');
      if (locBody && Array.isArray(data.locations)) {
        locBody.innerHTML = data.locations.length
          ? data.locations.map((loc) => {
              const ts = formatExactDateTime(loc.created_at);
              const badge = loc.loc_type === 'airport'
                ? '<span class="sa-badge sa-badge-dark">✈ AIRPORT</span>'
                : '<span class="sa-badge sa-badge-yellow">📍 CITY HUB</span>';
              return `
              <tr>
                <td><strong>${loc.name}</strong></td>
                <td>${badge}</td>
                <td>${loc.region || 'India'}</td>
                <td><small>${ts.dateStr} · ${ts.timeStr}</small></td>
                <td><button type="button" class="btn-danger-sm" data-del-loc="${loc.id}">Remove</button></td>
              </tr>`;
            }).join('')
          : '<tr><td colspan="5">No custom locations added yet.</td></tr>';

        locBody.querySelectorAll('[data-del-loc]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const id = btn.dataset.delLoc;
            if (!confirm('Remove this location from managed list?')) return;
            await fetch(`/api/admin/locations/${encodeURIComponent(id)}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${adminToken}` },
            });
            await syncLiveLocations();
            loadAdminDashboard();
          });
        });
      }

      const cBody = document.getElementById('adminCouponsBody');
      if (cBody && data.coupons) {
        cBody.innerHTML = data.coupons.map((c) => `
          <tr>
            <td><strong>${c.code}</strong></td>
            <td>${c.type.toUpperCase()}</td>
            <td><strong>${c.type === 'percent' ? c.value + '%' : '₹' + c.value}</strong></td>
            <td>₹${c.min_fare}</td>
            <td><button type="button" class="btn-danger-sm" data-del-coupon="${c.code}">Delete</button></td>
          </tr>
        `).join('');
        cBody.querySelectorAll('[data-del-coupon]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            await fetch(`/api/admin/coupons/${encodeURIComponent(btn.dataset.delCoupon)}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${adminToken}` },
            });
            loadAdminDashboard();
          });
        });
      }

      const custBody = document.getElementById('adminCustomersBody');
      if (custBody) {
        custBody.innerHTML = unifiedCustomers.length
          ? unifiedCustomers.map((c) => {
              const lastTs = formatExactDateTime(c.lastAt);
              return `
              <tr>
                <td><strong>${c.name}</strong></td>
                <td><strong>${c.phone}</strong></td>
                <td><small style="color:#4b5563;">${c.email}</small></td>
                <td><span class="sa-badge ${c.ordersCount ? 'sa-badge-yellow' : ''}" style="${c.ordersCount ? '' : 'background:#f3f4f6;color:#6b7280;'}">${c.ordersCount} ${c.ordersCount === 1 ? 'Order' : 'Orders'}</span></td>
                <td><strong>${formatINR(c.totalSpent)}</strong></td>
                <td><small><strong>${lastTs.dateStr}</strong> · ${lastTs.timeStr}</small></td>
              </tr>`;
            }).join('')
          : '<tr><td colspan="6">No customers yet.</td></tr>';
      }

      const iBody = document.getElementById('adminInquiriesBody');
      if (iBody) {
        iBody.innerHTML = data.inquiries.length
          ? data.inquiries.map((inq) => {
              const ts = formatExactDateTime(inq.created_at);
              return `
              <tr>
                <td><strong>${inq.name}</strong></td>
                <td>${inq.email}<br/><small>${inq.phone || '-'}</small></td>
                <td>${inq.topic}</td>
                <td>${inq.message}</td>
                <td><small>${ts.dateStr} · ${ts.timeStr}</small></td>
              </tr>`;
            }).join('')
          : '<tr><td colspan="5">No customer inquiries yet.</td></tr>';
      }

      const aBody = document.getElementById('adminAuditBody');
      if (aBody) {
        aBody.innerHTML = data.auditLogs.map((log) => {
          const ts = formatExactDateTime(log.created_at);
          return `
          <tr>
            <td><strong>${log.event}</strong></td>
            <td><code>${log.ip}</code></td>
            <td><small>${log.meta}</small></td>
            <td><small><strong>${ts.dateStr}</strong> · ${ts.timeStr}</small></td>
          </tr>`;
        }).join('');
      }
    } catch {
      // Ignore transient errors
    }
  }

  // Render 3 Executive Super Admin Graphs (Bar Graph + Donut Graph + Daily Trend Area Graph)
  function renderAdminCharts(analytics) {
    // 1. Revenue & Orders Bar Graph by Trip Mode
    const revCanvas = document.getElementById('adminRevenueChart');
    if (revCanvas && revCanvas.getContext) {
      const ctx = revCanvas.getContext('2d');
      const W = revCanvas.width;
      const H = revCanvas.height;
      ctx.clearRect(0, 0, W, H);
      const entries = [
        { label: 'One Way', rev: analytics.byTripType.oneWay.rev, cnt: analytics.byTripType.oneWay.count },
        { label: 'Round Trip', rev: analytics.byTripType.roundTrip.rev, cnt: analytics.byTripType.roundTrip.count },
        { label: 'Local', rev: analytics.byTripType.local.rev, cnt: analytics.byTripType.local.count },
        { label: 'Airport', rev: analytics.byTripType.airport.rev, cnt: analytics.byTripType.airport.count },
      ];
      const maxRev = Math.max(1000, ...entries.map((e) => e.rev));
      const padL = 24;
      const padR = 24;
      const padB = 42;
      const padT = 30;
      const chartH = H - padT - padB;
      const barW = 68;
      const gap = (W - padL - padR - entries.length * barW) / (entries.length + 1);

      ctx.strokeStyle = '#eef0f4';
      ctx.lineWidth = 1;
      for (let g = 0; g <= 4; g++) {
        const y = padT + (chartH / 4) * g;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(W - padR, y);
        ctx.stroke();
      }

      entries.forEach((e, i) => {
        const x = padL + gap + i * (barW + gap);
        const barH = Math.max(8, (e.rev / maxRev) * chartH);
        const y = padT + chartH - barH;
        const grad = ctx.createLinearGradient(0, y, 0, padT + chartH);
        grad.addColorStop(0, '#ffbe26');
        grad.addColorStop(1, '#f5a600');
        ctx.fillStyle = grad;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, barW, barH, [8, 8, 0, 0]);
        else ctx.rect(x, y, barW, barH);
        ctx.fill();

        ctx.fillStyle = '#1c1f24';
        ctx.font = '700 12px Poppins, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('₹' + e.rev.toLocaleString('en-IN'), x + barW / 2, y - 8);

        ctx.fillStyle = '#374151';
        ctx.font = '600 11.5px Poppins, sans-serif';
        ctx.fillText(`${e.label} (${e.cnt})`, x + barW / 2, H - 15);
      });
    }

    // 2. Order Status Donut Graph + Rich Legend
    const stCanvas = document.getElementById('adminStatusChart');
    const legendEl = document.getElementById('adminDonutLegend');
    const slices = [
      { label: 'Confirmed / Paid', val: analytics.byStatus.CONFIRMED || 0, color: '#f5a600' },
      { label: 'Driver Assigned', val: analytics.byStatus.DRIVER_ASSIGNED || 0, color: '#1c1f24' },
      { label: 'Completed', val: analytics.byStatus.COMPLETED || 0, color: '#16a34a' },
      { label: 'Cancelled', val: analytics.byStatus.CANCELLED || 0, color: '#ef4444' },
    ];
    const sumOrders = slices.reduce((s, x) => s + x.val, 0);

    if (stCanvas && stCanvas.getContext) {
      const ctx = stCanvas.getContext('2d');
      const W = stCanvas.width;
      const H = stCanvas.height;
      ctx.clearRect(0, 0, W, H);
      const cx = W / 2;
      const cy = H / 2;
      const r = 82;
      let start = -Math.PI / 2;

      if (sumOrders === 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = '#f3f4f6';
        ctx.fill();
      } else {
        slices.forEach((sl) => {
          const angle = (sl.val / sumOrders) * Math.PI * 2;
          if (angle > 0) {
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, r, start, start + angle);
            ctx.closePath();
            ctx.fillStyle = sl.color;
            ctx.fill();
            start += angle;
          }
        });
      }

      ctx.beginPath();
      ctx.arc(cx, cy, 50, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      ctx.fillStyle = '#1c1f24';
      ctx.font = '800 22px Poppins, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(sumOrders), cx, cy + 3);
      ctx.fillStyle = '#6b7280';
      ctx.font = '600 10px Poppins, sans-serif';
      ctx.fillText('ORDERS', cx, cy + 18);
    }

    if (legendEl) {
      legendEl.innerHTML = slices.map((sl) => `
        <div class="sa-legend-item">
          <span class="sa-legend-left">
            <span class="sa-legend-dot" style="background:${sl.color}"></span>
            ${sl.label}
          </span>
          <strong>${sl.val}</strong>
        </div>
      `).join('');
    }

    // 3. Daily Booking Volume & Revenue Trend Area/Line Graph
    const trCanvas = document.getElementById('adminTrendChart');
    if (trCanvas && trCanvas.getContext) {
      const ctx = trCanvas.getContext('2d');
      const W = trCanvas.width;
      const H = trCanvas.height;
      ctx.clearRect(0, 0, W, H);

      let pts = Array.isArray(analytics.byDay) && analytics.byDay.length ? [...analytics.byDay] : [];
      if (pts.length === 0) {
        pts = [{ day: 'Today', count: 0, rev: 0 }];
      }
      if (pts.length === 1) {
        pts = [{ day: 'Prev Day', count: 0, rev: 0 }, pts[0]];
      }

      const maxRev = Math.max(1000, ...pts.map((p) => p.rev));
      const padL = 44;
      const padR = 44;
      const padT = 32;
      const padB = 36;
      const chartW = W - padL - padR;
      const chartH = H - padT - padB;

      ctx.strokeStyle = '#eef0f4';
      ctx.lineWidth = 1;
      for (let g = 0; g <= 3; g++) {
        const y = padT + (chartH / 3) * g;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(W - padR, y);
        ctx.stroke();
      }

      const coords = pts.map((p, idx) => ({
        x: padL + (pts.length > 1 ? (idx / (pts.length - 1)) * chartW : chartW / 2),
        y: padT + chartH - (p.rev / maxRev) * chartH,
        ...p,
      }));

      // Golden Area Fill
      const areaGrad = ctx.createLinearGradient(0, padT, 0, padT + chartH);
      areaGrad.addColorStop(0, 'rgba(245, 166, 0, 0.34)');
      areaGrad.addColorStop(1, 'rgba(245, 166, 0, 0.02)');
      ctx.beginPath();
      ctx.moveTo(coords[0].x, padT + chartH);
      coords.forEach((c) => ctx.lineTo(c.x, c.y));
      ctx.lineTo(coords[coords.length - 1].x, padT + chartH);
      ctx.closePath();
      ctx.fillStyle = areaGrad;
      ctx.fill();

      // Crisp Taxi-Yellow Trend Line
      ctx.beginPath();
      coords.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
      ctx.strokeStyle = '#f5a600';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Charcoal Data Nodes & Labels
      coords.forEach((c) => {
        ctx.beginPath();
        ctx.arc(c.x, c.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = '#1c1f24';
        ctx.fill();
        ctx.strokeStyle = '#ffbe26';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = '#1c1f24';
        ctx.font = '700 11.5px Poppins, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`₹${c.rev.toLocaleString('en-IN')} (${c.count})`, c.x, c.y - 11);

        ctx.fillStyle = '#6b7280';
        ctx.font = '600 11px Poppins, sans-serif';
        ctx.fillText(c.day, c.x, H - 12);
      });
    }
  }

  document.getElementById('adminAddLocationForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fb = document.getElementById('addLocationFeedback');
    if (fb) fb.hidden = true;
    try {
      const resp = await fetch('/api/admin/locations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          name: document.getElementById('newLocName').value.trim(),
          locType: document.getElementById('newLocType').value,
          region: document.getElementById('newLocRegion').value.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to add location');
      if (fb) {
        fb.style.color = '#15803d';
        fb.textContent = '✅ Location added & live in website search dropdowns!';
        fb.hidden = false;
      }
      e.target.reset();
      await syncLiveLocations();
      loadAdminDashboard();
    } catch (err) {
      if (fb) {
        fb.style.color = '#dc3545';
        fb.textContent = err.message;
        fb.hidden = false;
      }
    }
  });

  document.getElementById('adminAddCarForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fb = document.getElementById('addCarFeedback');
    fb.hidden = true;
    try {
      const resp = await fetch('/api/admin/fleet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          name: document.getElementById('newCarName').value.trim(),
          seats: document.getElementById('newCarSeats').value.trim(),
          bags: document.getElementById('newCarBags').value.trim(),
          ratePerKm: Number(document.getElementById('newCarRate').value),
          discountPct: Number(document.getElementById('newCarDiscount').value),
          image: document.getElementById('newCarImage').value,
          fuels: document.getElementById('newCarFuels').value.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to add car');
      fb.style.color = '#1cb24a';
      fb.textContent = `✅ Added "${data.car.name}" to live fleet!`;
      fb.hidden = false;
      e.target.reset();
      loadAdminDashboard();
    } catch (err) {
      fb.style.color = '#dc3545';
      fb.textContent = err.message;
      fb.hidden = false;
    }
  });

  document.getElementById('adminAddCouponForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    await fetch('/api/admin/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        code: document.getElementById('newCouponCode').value.trim(),
        type: document.getElementById('newCouponType').value,
        value: Number(document.getElementById('newCouponVal').value),
        minFare: Number(document.getElementById('newCouponMin').value),
      }),
    });
    e.target.reset();
    loadAdminDashboard();
  });

  // Super Admin WhatsApp Compact Dot & Click-to-Reveal Popover Controller
  let waPollTimer = null;

  const waDotTrigger = document.getElementById('waDotTrigger');
  const waMiniPopover = document.getElementById('waMiniPopover');
  const waDotWrap = document.getElementById('waDotWrap');

  waDotTrigger?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!waMiniPopover) return;
    const nextOpen = waMiniPopover.hidden;
    waMiniPopover.hidden = !nextOpen;
    waDotTrigger.setAttribute('aria-expanded', String(nextOpen));
  });

  document.addEventListener('click', (e) => {
    if (waMiniPopover && !waMiniPopover.hidden && waDotWrap && !waDotWrap.contains(e.target)) {
      waMiniPopover.hidden = true;
      waDotTrigger?.setAttribute('aria-expanded', 'false');
    }
  });

  function renderWaState(wa) {
    const dot = document.getElementById('waStatusDot');
    const txt = document.getElementById('waStatusText');
    const phoneEl = document.getElementById('waPopoverPhone');
    const btnConn = document.getElementById('btnWaConnect');
    const btnDisc = document.getElementById('btnWaDisconnect');
    const qrPanel = document.getElementById('waQrPanel');
    const qrImg = document.getElementById('waQrImg');
    if (!dot || !txt) return;

    if (wa.status === 'CONNECTED') {
      dot.className = 'wa-dot connected';
      if (phoneEl) phoneEl.textContent = wa.connectedPhone || 'Connected';
      txt.textContent = `Active · Auto-OTP & Receipt ON (${wa.messagesSentCount || 0} sent)`;
      btnConn.hidden = true;
      btnDisc.hidden = false;
      qrPanel.hidden = true;
      if (waPollTimer) { clearInterval(waPollTimer); waPollTimer = null; }
    } else if (wa.status === 'QR_READY' && wa.qrDataUrl) {
      dot.className = 'wa-dot connecting';
      if (phoneEl) phoneEl.textContent = 'Scan QR Below';
      txt.textContent = 'Waiting for WhatsApp phone scan...';
      btnConn.hidden = true;
      btnDisc.hidden = false;
      qrImg.src = wa.qrDataUrl;
      qrPanel.hidden = false;
    } else if (wa.status === 'CONNECTING') {
      dot.className = 'wa-dot connecting';
      if (phoneEl) phoneEl.textContent = 'Connecting...';
      txt.textContent = 'Generating live QR code...';
      btnConn.hidden = true;
      btnDisc.hidden = false;
    } else {
      dot.className = 'wa-dot disconnected';
      if (phoneEl) phoneEl.textContent = 'Not Linked';
      txt.textContent = wa.lastError || 'Click below to link WhatsApp for live OTPs';
      btnConn.hidden = false;
      btnDisc.hidden = true;
      qrPanel.hidden = true;
    }
  }

  async function pollWaStatus() {
    if (!adminToken) return;
    try {
      const resp = await fetch('/api/admin/whatsapp/status', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (resp.ok) renderWaState(await resp.json());
    } catch {}
  }

  document.getElementById('btnWaConnect')?.addEventListener('click', async () => {
    if (!adminToken) return;
    renderWaState({ status: 'CONNECTING' });
    await fetch('/api/admin/whatsapp/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ fresh: true }),
    });
    pollWaStatus();
    if (waPollTimer) clearInterval(waPollTimer);
    waPollTimer = setInterval(pollWaStatus, 2000);
  });

  document.getElementById('btnWaDisconnect')?.addEventListener('click', async () => {
    if (!adminToken) return;
    if (waPollTimer) { clearInterval(waPollTimer); waPollTimer = null; }
    const resp = await fetch('/api/admin/whatsapp/disconnect', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (resp.ok) renderWaState(await resp.json());
  });

  document.getElementById('btnAdminRefresh').addEventListener('click', () => {
    loadAdminDashboard();
    pollWaStatus();
  });
  document.getElementById('btnAdminLogout').addEventListener('click', () => {
    adminToken = '';
    sessionStorage.removeItem('safarri_admin_token');
    // About Us 3-Tab Switcher (About Us | Journey | Leadership Team)
  document.querySelectorAll('[data-about-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.aboutTab;
      document.querySelectorAll('[data-about-tab]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.about-tab-panel').forEach((p) => {
        p.hidden = p.id !== `aboutPanel-${t}`;
      });
    });
  });

  // Careers Role Filter
  document.querySelectorAll('[data-career-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.careerCat;
      document.querySelectorAll('[data-career-cat]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('#careersGrid [data-role-cat]').forEach((card) => {
        card.style.display = cat === 'all' || card.dataset.roleCat === cat ? '' : 'none';
      });
    });
  });

  updateHeaderAdminState();
    switchView('home');
  });

  document.getElementById('btnAdminExportCsv').addEventListener('click', () => {
    if (!adminCache || !adminCache.bookings.length) return;
    const headers = ['BookingCode', 'Customer', 'Phone', 'From', 'To', 'PickupDate', 'Vehicle', 'TotalFare', 'Status'];
    const rows = adminCache.bookings.map((b) => [
      b.booking_code, b.customer_name, b.customer_phone, b.from_city, b.to_city || '',
      b.pickup_date, b.car_name, b.total_fare, b.payment_status,
    ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sarath-bookings.csv';
    a.click();
    URL.revokeObjectURL(url);
  });

  // -------------------------------------------------------------------------
  // 3D PERSPECTIVE HIGHWAY & GLASS DEPTH CANVAS + HERO PARALLAX
  // -------------------------------------------------------------------------
  function initHero3DCanvas() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = document.getElementById('hero3dCanvas');
    const heroSec = document.getElementById('heroSection');
    const heroBg = document.getElementById('heroBg');
    if (!canvas || !heroSec) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let mouseX = 0;
    let mouseY = 0;

    function resize() {
      width = canvas.width = heroSec.offsetWidth;
      height = canvas.height = heroSec.offsetHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    heroSec.addEventListener('mousemove', (e) => {
      const r = heroSec.getBoundingClientRect();
      mouseX = ((e.clientX - r.left) / r.width - 0.5) * 2;
      mouseY = ((e.clientY - r.top) / r.height - 0.5) * 2;
      if (heroBg) {
        heroBg.style.transform = `scale(1.06) translate3d(${(-mouseX * 10).toFixed(1)}px, ${(-mouseY * 8).toFixed(1)}px, 0)`;
      }
    });

    const nodes = Array.from({ length: 42 }, () => ({
      x: (Math.random() - 0.5) * 1400,
      y: (Math.random() - 0.5) * 520,
      z: Math.random() * 900 + 120,
      r: Math.random() * 2.2 + 0.9,
      hue: Math.random() > 0.72 ? '243,109,37' : '56,208,255',
    }));

    function draw() {
      ctx.clearRect(0, 0, width, height);
      const cx = width / 2 + mouseX * 36;
      const cy = height * 0.48 + mouseY * 20;

      // Subtle 3D perspective horizon grid lines
      ctx.strokeStyle = 'rgba(130, 224, 255, 0.11)';
      ctx.lineWidth = 1;
      for (let i = -6; i <= 6; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 24, cy + 40);
        ctx.lineTo(cx + i * 220, height + 40);
        ctx.stroke();
      }

      // 3D depth particles drifting smoothly toward camera
      for (const n of nodes) {
        n.z -= 1.35;
        if (n.z <= 80) {
          n.z = 1000;
          n.x = (Math.random() - 0.5) * 1400;
          n.y = (Math.random() - 0.5) * 520;
        }
        const scale = 340 / n.z;
        const px = cx + n.x * scale;
        const py = cy + n.y * scale;
        const alpha = Math.min(0.65, (1000 - n.z) / 900);
        ctx.beginPath();
        ctx.fillStyle = `rgba(${n.hue}, ${alpha.toFixed(2)})`;
        ctx.arc(px, py, Math.max(0.8, n.r * scale * 1.4), 0, Math.PI * 2);
        ctx.fill();
      }

      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  // -------------------------------------------------------------------------
  // Interactive 3D Pointer-Tracking Tilt & Scroll-Triggered 3D Reveals
  // -------------------------------------------------------------------------
  function init3DTilt() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tiltTargets = document.querySelectorAll('.promo-card, .trip-card, .gallery-card');
    tiltTargets.forEach((card) => {
      card.classList.add('tilt-card');
      const glare = document.createElement('div');
      glare.className = 'tilt-glare';
      card.appendChild(glare);

      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;
        const y = (e.clientY - rect.top) / rect.height;
        const rotateY = (x - 0.5) * 9;
        const rotateX = (0.5 - y) * 9;
        card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-4px)`;
        glare.style.opacity = '1';
        glare.style.background = `radial-gradient(circle at ${Math.round(x * 100)}% ${Math.round(y * 100)}%, rgba(255,255,255,0.28), transparent 58%)`;
      });

      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
        glare.style.opacity = '0';
      });
    });
  }

  function initScrollReveals() {
    const revealEls = document.querySelectorAll(
      '.section-promos, .section-usp, .section-services, .section-intro, .section-editorial, .seo-category'
    );
    revealEls.forEach((el) => el.classList.add('reveal-3d'));

    if (!('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('in-view'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
    );
    revealEls.forEach((el) => observer.observe(el));
  }

  // -------------------------------------------------------------------------
  // TRIPTITAN-INSPIRED CINEMA SLIDESHOW, HEADER SCROLL, FLEET ACCORDION & SPLIT SERVICES
  // -------------------------------------------------------------------------
  function initScrollHeader() {
    const header = document.getElementById('sv_header');
    if (!header) return;
    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function initCinemaSlideshow() {
    const slides = document.querySelectorAll('#heroPlanScenes .hero-car-slide');
    if (!slides.length) return;
    let userClickedTab = false;
    document.querySelectorAll('.trip-tab').forEach((btn) => {
      btn.addEventListener('click', () => { userClickedTab = true; });
    });
    document.querySelectorAll('#heroSlideDots .h-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        userClickedTab = true;
        setTripTab(dot.dataset.dotTrip);
      });
    });

    const planOrder = ['oneWay', 'roundTrip', 'local', 'airport'];
    let idx = 0;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setInterval(() => {
        if (userClickedTab) return;
        idx = (idx + 1) % planOrder.length;
        syncHeroPlanBackdrop(planOrder[idx]);
      }, 4800);
    }
  }

  function initFleetAccordion() {
    const cards = document.querySelectorAll('.fleet-acc-card');
    cards.forEach((card) => {
      const activate = () => {
        cards.forEach((c) => c.classList.remove('active'));
        card.classList.add('active');
      };
      card.addEventListener('mouseenter', activate);
      card.addEventListener('click', activate);
    });

    document.querySelectorAll('[data-quick-explore]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setTripTab(btn.dataset.quickExplore);
        searchForm.requestSubmit();
      });
    });
  }

  function initServicesSplitShowcase() {
    const SERVICE_DATA = {
      roundtrip: {
        img: '/assets/service-roundtrip.jpg',
        pill: '01 · OUTSTATION',
        title: 'ROUNDTRIP CABS',
        desc: 'Our premium roundtrip services will pamper you with an absolutely comfortable drive from your doorstep & back. Our chauffeurs are not only courteous but are also expert travel companions that will make your road travel memorable.',
        benefits: ['👨‍✈️ Expert Chauffeurs', '🛡️ Safety Certified', '📍 Multiple Stops'],
        preset: 'roundTrip',
        cta: 'Book Roundtrip Cab ↗',
      },
      oneway: {
        img: '/assets/service-oneway.jpg',
        pill: '02 · INTERCITY',
        title: 'ONEWAY DROPS',
        desc: 'Our network of over 15 lakh one way routes ensures that there is no corner of the country that you can’t travel with us. Pay only one side charge at rock bottom rates. If you need to be somewhere, we’ll get you there.',
        benefits: ['🗺️ 15 Lakh Routes', '💰 Lowest Fares', '✅ All Inclusive Prices'],
        preset: 'oneWay',
        cta: 'Book One-Way Drop ↗',
      },
      local: {
        img: '/assets/service-local.jpg',
        pill: '03 · CITY HOURLY',
        title: 'LOCAL RENTALS',
        desc: 'Book our flexible hourly rental cabs and get chauffeured within the city for your business meetings or shopping chores. Our local rentals are available for 4 hours, 8 hours or 12 hours, based on your needs.',
        benefits: ['📦 Flexible Packages', '🚘 Cab At Your Disposal', '📍 Multiple Stops'],
        preset: 'local',
        cta: 'Book Local Rental ↗',
      },
      airport: {
        img: '/assets/service-airport.jpg',
        pill: '04 · TERMINAL EXPRESS',
        title: 'AIRPORT TRANSFERS',
        desc: 'We care about your flight as much as you do. Our airport transfer services across airports in the country offer pickups and drops with complete reliability. Book in advance and rest easy — we will take care of the rest.',
        benefits: ['⏰ Reliability Guaranteed', '💰 Lowest Fares', '🤝 Courteous Chauffeurs'],
        preset: 'airport',
        cta: 'Book Airport Transfer ↗',
      },
    };

    const buttons = document.querySelectorAll('.svc-sel-card');
    const stageImg = document.getElementById('serviceStageImg');
    const stagePill = document.getElementById('serviceStagePill');
    const stageTitle = document.getElementById('serviceStageTitle');
    const stageDesc = document.getElementById('serviceStageDesc');
    const stageBenefits = document.getElementById('serviceStageBenefits');
    const stageCta = document.getElementById('serviceStageCta');

    function selectService(key) {
      const d = SERVICE_DATA[key];
      if (!d) return;
      buttons.forEach((b) => b.classList.toggle('active', b.dataset.svc === key));
      if (stageImg) stageImg.src = d.img;
      if (stagePill) stagePill.textContent = d.pill;
      if (stageTitle) stageTitle.textContent = d.title;
      if (stageDesc) stageDesc.textContent = d.desc;
      if (stageBenefits) stageBenefits.innerHTML = d.benefits.map((b) => `<span>${b}</span>`).join('');
      if (stageCta) {
        stageCta.dataset.preset = d.preset;
        stageCta.textContent = d.cta;
      }
    }

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => selectService(btn.dataset.svc));
      btn.addEventListener('mouseenter', () => selectService(btn.dataset.svc));
    });

    const floatingConcierge = document.getElementById('floatingConciergeBtn');
    const chatbotEl = document.getElementById('savaariChatbot');
    const launcherWrap = document.getElementById('catBotLauncherWrap');
    const closeChatbotBtn = document.getElementById('closeChatbotBtn');
    const cbMessages = document.getElementById('cbMessages');
    const cbForm = document.getElementById('cbForm');
    const cbInput = document.getElementById('cbInput');

    function appendChatMsg(role, html) {
      if (!cbMessages) return;
      const div = document.createElement('div');
      div.className = `cb-msg ${role}`;
      div.innerHTML = html;
      cbMessages.appendChild(div);
      cbMessages.scrollTop = cbMessages.scrollHeight;
    }

    function getSavaariBotReply(raw) {
      const q = (raw || '').toLowerCase();
      if (/^(hi|hello|hey|vanakkam|namaste|good\s)/i.test(q)) {
        return 'Hello! 🐾 Welcome to <strong>Sarath Cabs</strong>. I can help you with <strong>cab fares, One Way / Round Trip / Local / Airport bookings, Char Dham 2026 packages, cancellations</strong>, or <strong>24×7 helpline</strong>. What are you planning today?';
      }
      if (q.includes('fare') || q.includes('price') || q.includes('rate') || q.includes('cost') || q.includes('km')) {
        return 'Our transparent fares start from:<br>• <strong>One Way / Outstation</strong>: from <strong>₹13.5/km</strong> (Hatchback/Sedan), SUVs from ₹17/km<br>• <strong>Local Hourly</strong>: 8 Hr / 80 Km &amp; 12 Hr / 120 Km packages<br>• <strong>Airport Transfers</strong>: Fixed upfront fares with live flight tracking<br>Enter your route in the yellow box above and click <strong>EXPLORE CABS</strong> for exact quotes!';
      }
      if (q.includes('char dham') || q.includes('chardham') || q.includes('kedarnath') || q.includes('badrinath') || q.includes('yatra')) {
        return '<strong>Char Dham Yatra 2026 Cabs</strong> start at <strong>₹4,325/day</strong> from Haridwar/Dehradun/Rishikesh (₹4,696/day from Delhi NCR). Includes 1 Dham, 2 Dhams &amp; 4 Dhams with Uttarakhand-registered cabs &amp; hill permits! Click the <strong>CHARDHAM CAB PACKAGES</strong> card on Home to book.';
      }
      if (q.includes('cancel') || q.includes('refund')) {
        return '<strong>Free Cancellation</strong> is available up to <strong>1 hour before pickup</strong> on standard outstation, local &amp; airport cabs! (For Char Dham packages: 50% refund if cancelled 12+ hrs before pickup.)';
      }
      if (q.includes('book') || q.includes('how') || q.includes('reserve')) {
        return 'Booking takes under 60 seconds:<br>1. Choose <strong>ONE WAY, ROUND TRIP, LOCAL, or AIRPORT</strong><br>2. Enter pickup city, destination, date &amp; time<br>3. Click <strong>EXPLORE CABS</strong>, pick your car &amp; confirm via Razorpay or ₹0 advance!';
      }
      if (q.includes('airport') || q.includes('flight')) {
        return '<strong>Sarath Airport Cabs</strong> offer 100% on-time terminal pickup &amp; drop across all major Indian airports with live flight tracking and zero waiting stress.';
      }
      if (q.includes('local') || q.includes('hour') || q.includes('city')) {
        return '<strong>Local Hourly Cabs</strong> are available in flexible <strong>4 Hr / 40 Km, 8 Hr / 80 Km, and 12 Hr / 120 Km</strong> packages with a dedicated chauffeur for multiple city stops.';
      }
      if (q.includes('tempo') || q.includes('group') || q.includes('bus') || q.includes('seater')) {
        return 'Traveling with a big group? We offer clean AC <strong>9, 12, 16, 20 &amp; 26-Seater Tempo Travellers &amp; Minibuses</strong> across India! Check <em>Tempo Travellers and Minibuses</em> in the footer.';
      }
      if (q.includes('otp') || q.includes('login') || q.includes('whatsapp')) {
        return 'Click the <strong>User Icon</strong> in the top-right header and enter your 10-digit mobile number — you will receive an instant <strong>6-digit OTP on WhatsApp</strong> to sign in and view your bookings!';
      }
      if (q.includes('contact') || q.includes('help') || q.includes('phone') || q.includes('call') || q.includes('support') || q.includes('number')) {
        return 'Our <strong>24×7 Travel Desk</strong> is always ready for you! Call <a href="tel:9045450000"><strong>90 4545 0000</strong></a> anytime for custom itineraries or instant booking assistance.';
      }
      if (q.includes('thank') || q.includes('bye') || q.includes('ok')) {
        return 'You\'re most welcome! 🐾 Have a safe and happy journey with <strong>Sarath Cabs</strong>. I\'m right here at the side whenever you need me!';
      }
      return 'Great question! For instant quotes, enter your cities in the booking bar above, or call our 24×7 Travel Expert at <a href="tel:9045450000"><strong>90 4545 0000</strong></a>. You can also tap any quick topic below!';
    }

    let greeted = false;
    function openChatbot() {
      if (!chatbotEl) return;
      chatbotEl.hidden = false;
      if (launcherWrap) launcherWrap.style.display = 'none';
      if (!greeted) {
        greeted = true;
        appendChatMsg('bot', 'Hi there! 🐾 I\'m your <strong>24×7 Travel Assistant</strong>. Ask me anything about <strong>cab fares, booking, Char Dham 2026, airport transfers, or cancellations</strong>!');
      }
      if (cbInput) setTimeout(() => cbInput.focus(), 120);
    }

    function closeChatbot() {
      if (chatbotEl) chatbotEl.hidden = true;
      if (launcherWrap) launcherWrap.style.display = 'flex';
    }

    if (floatingConcierge) {
      floatingConcierge.addEventListener('click', openChatbot);
    }
    if (closeChatbotBtn) {
      closeChatbotBtn.addEventListener('click', closeChatbot);
    }
    document.querySelectorAll('#cbQuickChips .cb-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const text = chip.dataset.q || chip.textContent;
        appendChatMsg('user', text);
        setTimeout(() => appendChatMsg('bot', getSavaariBotReply(text)), 260);
      });
    });
    if (cbForm && cbInput) {
      const cbInputStage = document.getElementById('cbInputStage');
      const cbKittyHead = document.getElementById('cbKittyHead');
      const cbTypePupilL = document.getElementById('cbTypePupilL');
      const cbTypePupilR = document.getElementById('cbTypePupilR');
      let keyTimer = null;

      function updateInputKittyGaze() {
        if (!cbTypePupilL || !cbTypePupilR || !cbKittyHead) return;
        const pos = typeof cbInput.selectionStart === 'number' ? cbInput.selectionStart : cbInput.value.length;
        // Map typing position (0..28 chars) smoothly from left side of input box (-2.2px) across to right (+1.8px), looking DOWN (+2.1px) at typed letters
        const ratio = Math.min(1, Math.max(0, pos / 28));
        const tx = -2.2 + ratio * 4.0;
        const ty = 2.1;
        cbTypePupilL.style.transform = `translate(${tx.toFixed(2)}px, ${ty}px)`;
        cbTypePupilR.style.transform = `translate(${tx.toFixed(2)}px, ${ty}px)`;
        const tilt = -4 + ratio * 8;
        cbKittyHead.style.setProperty('--cb-kitty-tilt', `${tilt.toFixed(1)}deg`);
      }

      cbInput.addEventListener('focus', () => {
        cbInputStage?.classList.add('is-peeking');
        updateInputKittyGaze();
      });

      cbInput.addEventListener('blur', () => {
        if (!cbInput.value.trim()) {
          cbInputStage?.classList.remove('is-peeking', 'is-keystroke');
          if (cbTypePupilL && cbTypePupilR) {
            cbTypePupilL.style.transform = 'translate(0px, 0.8px)';
            cbTypePupilR.style.transform = 'translate(0px, 0.8px)';
          }
        }
      });

      cbInput.addEventListener('input', () => {
        cbInputStage?.classList.add('is-peeking', 'is-keystroke');
        updateInputKittyGaze();
        clearTimeout(keyTimer);
        keyTimer = setTimeout(() => cbInputStage?.classList.remove('is-keystroke'), 220);
      });

      cbInput.addEventListener('keyup', updateInputKittyGaze);
      cbInput.addEventListener('click', updateInputKittyGaze);

      cbForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = cbInput.value.trim();
        if (!text) return;
        appendChatMsg('user', text);
        cbInput.value = '';
        updateInputKittyGaze();
        setTimeout(() => appendChatMsg('bot', getSavaariBotReply(text)), 280);
      });
    }

    // =====================================================================
    // LIVE INTERACTIVE CAT REACTIONS: Mouse Eye-Tracking, Blink, Eye-Roll & Tongue Blep!
    // =====================================================================
    const catRig = document.getElementById('catRig');
    const pupilL = document.getElementById('catPupilL');
    const pupilR = document.getElementById('catPupilR');
    const peekBubble = document.getElementById('catPeekBubble');
    if (catRig && pupilL && pupilR && floatingConcierge) {
      let busyReaction = false;

      // 1. Live 360° Eye Tracking Following Mouse Cursor & Form Activity
      window.addEventListener('mousemove', (e) => {
        if (busyReaction || (chatbotEl && !chatbotEl.hidden)) return;
        const rect = catRig.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.55;
        const cy = rect.top + rect.height * 0.48;
        const angle = Math.atan2(e.clientY - cy, e.clientX - cx);
        const dist = Math.min(4.2, Math.hypot(e.clientX - cx, e.clientY - cy) / 55);
        const tx = Math.cos(angle) * dist;
        const ty = Math.sin(angle) * dist;
        pupilL.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`;
        pupilR.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`;
        const headTilt = Math.max(-6, Math.min(6, (e.clientY - cy) / 90));
        catRig.style.transform = `rotate(${headTilt.toFixed(1)}deg)`;
      }, { passive: true });

      // 2. Natural Eyelid Blink every ~3.8s
      setInterval(() => {
        if (chatbotEl && !chatbotEl.hidden) return;
        catRig.classList.add('is-blinking');
        setTimeout(() => catRig.classList.remove('is-blinking'), 150);
      }, 3800);

      // 3. Playful Spontaneous Reactions: Eye-Roll (Kanna Uruttum) & Tongue Blep (Naakkaa Neetti Kaattum)
      function triggerEyeRoll(msg) {
        busyReaction = true;
        catRig.classList.add('is-eyeroll');
        if (peekBubble && msg) peekBubble.textContent = msg;
        setTimeout(() => {
          catRig.classList.remove('is-eyeroll');
          busyReaction = false;
        }, 1250);
      }

      function triggerBlep(msg, ms = 1800) {
        catRig.classList.add('is-blep');
        if (peekBubble && msg) peekBubble.textContent = msg;
        setTimeout(() => catRig.classList.remove('is-blep'), ms);
      }

      let reactStep = 0;
      setInterval(() => {
        if (chatbotEl && !chatbotEl.hidden) return;
        reactStep = (reactStep + 1) % 3;
        if (reactStep === 0) triggerEyeRoll('Checking your trip! 👀');
        else if (reactStep === 1) triggerBlep('Psst... click me! 😛', 1900);
        else if (peekBubble) peekBubble.textContent = 'Need a cab? Ask me! 🐾';
      }, 5200);

      // 4. Context-Aware Reactions When User Fills Booking Form or Hovers EXPLORE CABS!
      document.addEventListener('focusin', (e) => {
        if (e.target && e.target.closest('#bookingWidget')) {
          floatingConcierge.classList.add('cat-awake');
          triggerEyeRoll('Ooh, road trip?! 🚗');
          setTimeout(() => floatingConcierge.classList.remove('cat-awake'), 2600);
        }
      });

      const exploreBtn = document.getElementById('exploreCabsBtn');
      if (exploreBtn) {
        exploreBtn.addEventListener('mouseenter', () => {
          floatingConcierge.classList.add('cat-awake');
          triggerBlep('Let\'s gooo! 🐾😛', 2000);
        });
        exploreBtn.addEventListener('mouseleave', () => {
          setTimeout(() => floatingConcierge.classList.remove('cat-awake'), 900);
        });
      }

      floatingConcierge.addEventListener('mouseenter', () => {
        triggerBlep('Meow! Click to chat 😛', 1600);
      });
    }
  }

  // Auto-popup 24x7 Travel Expert Ad Poster once per session on scroll (matching Sarath.in)
  function initScrollExpertPopup() {
    if (sessionStorage.getItem('safarri_expert_shown')) return;
    const onScrollPopup = () => {
      if (window.scrollY > 480 && document.getElementById('view-home')?.classList.contains('active')) {
        sessionStorage.setItem('safarri_expert_shown', '1');
        window.removeEventListener('scroll', onScrollPopup);
        if (modalBackdrop.hidden) {
          modalBackdrop.hidden = false;
          expertModal.hidden = false;
        }
      }
    };
    window.addEventListener('scroll', onScrollPopup, { passive: true });
  }

  // Live Typewriter Animation inside FROM / TO Search Bars
  let typistTimer = null;
  function initSearchTypist() {
    if (typistTimer) clearInterval(typistTimer);
    const fromSamples = ['Chennai, Tamil Nadu', 'Bangalore, Karnataka', 'Coimbatore, Tamil Nadu', 'Mumbai, Maharashtra', 'Hyderabad, Telangana'];
    const toSamples = ['Tiruvannamalai, Tamil Nadu', 'Pondicherry, Puducherry', 'Mysore, Karnataka', 'Ooty, Tamil Nadu', 'Coorg, Karnataka'];
    let wordIdx = 0;
    let charIdx = 0;
    let deleting = false;

    typistTimer = setInterval(() => {
      const fromEl = document.getElementById('pickupInput');
      const toEl = document.getElementById('dropInput');
      const wFrom = fromSamples[wordIdx % fromSamples.length];
      const wTo = toSamples[wordIdx % toSamples.length];
      const maxLen = Math.max(wFrom.length, wTo.length);

      if (!deleting) {
        charIdx += 1;
        if (charIdx > maxLen + 10) deleting = true;
      } else {
        charIdx -= 1;
        if (charIdx <= 0) {
          deleting = false;
          wordIdx += 1;
        }
      }

      if (fromEl && document.activeElement !== fromEl && !fromEl.value) {
        fromEl.placeholder = wFrom.slice(0, Math.min(charIdx, wFrom.length)) + (charIdx <= wFrom.length ? '|' : '');
      }
      if (toEl && document.activeElement !== toEl && !toEl.value) {
        toEl.placeholder = wTo.slice(0, Math.min(charIdx, wTo.length)) + (charIdx <= wTo.length ? '|' : '');
      }
    }, 85);
  }

  // About Us 3-Tab Switcher (About Us | Journey | Leadership Team)
  document.querySelectorAll('[data-about-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.aboutTab;
      document.querySelectorAll('[data-about-tab]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.about-tab-panel').forEach((p) => {
        p.hidden = p.id !== `aboutPanel-${t}`;
      });
    });
  });

  // Careers Role Filter
  document.querySelectorAll('[data-career-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.careerCat;
      document.querySelectorAll('[data-career-cat]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('#careersGrid [data-role-cat]').forEach((card) => {
        card.style.display = cat === 'all' || card.dataset.roleCat === cat ? '' : 'none';
      });
    });
  });

  // Char Dham 1 DHAM / 2 DHAMS / 4 DHAMS Interactive Controller
  (function initCharDhamPage() {
    const itins = {
      '1': ['Kedarnath Dham', 'Badrinath Dham', 'Gangotri Dham', 'Yamunotri Dham'],
      '2': ['Kedarnath & Badrinath (Do Dham)', 'Yamunotri & Gangotri (Do Dham)'],
      '4': ['Kedarnath, Badrinath, Gangotri, Yamunotri'],
    };
    const dhamTabs = document.querySelectorAll('.cd-dham-tab');
    const itinSelect = document.getElementById('cdItinerary');
    const cdForm = document.getElementById('charDhamBookingForm');
    if (dhamTabs.length && itinSelect) {
      dhamTabs.forEach((btn) => {
        btn.addEventListener('click', () => {
          const d = btn.dataset.dham || '4';
          dhamTabs.forEach((b) => b.classList.toggle('active', b === btn));
          const list = itins[d] || itins['4'];
          itinSelect.innerHTML = list.map((item) => `<option value="${item}">${item}</option>`).join('');
        });
      });
    }
    if (cdForm) {
      cdForm.addEventListener('submit', (e) => {
        e.preventDefault();
        state.tripType = 'roundTrip';
        state.fromCity = document.getElementById('cdFromCity')?.value || 'Haridwar, Uttarakhand';
        state.toCity = document.getElementById('cdItinerary')?.value || 'Kedarnath, Badrinath, Gangotri, Yamunotri';
        state.pickupDate = document.getElementById('cdPickupDate')?.value || state.pickupDate;
        state.returnDate = document.getElementById('cdReturnDate')?.value || state.returnDate;
        state.pickupTime = document.getElementById('cdPickupTime')?.value || '7:00 AM';
        setTripTab('roundTrip');
        navigateTo('home');
        setTimeout(() => {
          const form = document.getElementById('cabSearchForm');
          if (form) form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
        }, 60);
      });
    }
    document.querySelectorAll('.cd-quick-book').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tripType = 'roundTrip';
        state.fromCity = btn.dataset.cdFrom || 'Haridwar, Uttarakhand';
        state.toCity = btn.dataset.cdTo || 'Kedarnath, Uttarakhand';
        setTripTab('roundTrip');
        navigateTo('home');
        setTimeout(() => {
          const form = document.getElementById('cabSearchForm');
          if (form) form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
        }, 60);
      });
    });
  })();

  updateHeaderAdminState();
  renderBookingFields();
  renderBlogGrid();
  syncLiveLocations();
  initSearchTypist();
  initScrollHeader();
  initCinemaSlideshow();
  initFleetAccordion();
  initServicesSplitShowcase();
  initHero3DCanvas();
  init3DTilt();
  initScrollReveals();
  initScrollExpertPopup();
})();
