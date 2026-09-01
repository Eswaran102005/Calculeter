/* ==========================================================================
   InstaCalc - Core JavaScript Engine
   Features: Expression Evaluator, Audio Synth, History Film Tape,
             Unit Converter, Particle Effects, Theme Switcher, Keyboard Listeners
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {

  // --- 1. DOM Elements Reference ---
  const body = document.body;
  const themeMenuBtn = document.getElementById('theme-menu-btn');
  const themeDropdown = document.getElementById('theme-dropdown');
  const soundToggleBtn = document.getElementById('sound-toggle');
  const angleToggleBtn = document.getElementById('angle-toggle');
  const sciToggleBtn = document.getElementById('sci-toggle-btn');
  const scientificPanel = document.getElementById('scientific-panel');
  
  const historyToggleBtn = document.getElementById('history-toggle');
  const historyPanel = document.getElementById('history-panel');
  const closeHistoryBtn = document.getElementById('close-history-btn');
  const clearHistoryBtn = document.getElementById('clear-history-btn');
  const historyList = document.getElementById('history-list');
  const emptyHistoryMsg = document.getElementById('empty-history-msg');

  const converterToggleBtn = document.getElementById('converter-toggle');
  const converterPanel = document.getElementById('converter-panel');
  const closeConverterBtn = document.getElementById('close-converter-btn');
  const converterCategory = document.getElementById('converter-category');
  const convFromVal = document.getElementById('conv-from-val');
  const convFromUnit = document.getElementById('conv-from-unit');
  const convToVal = document.getElementById('conv-to-val');
  const convToUnit = document.getElementById('conv-to-unit');
  const convSwapBtn = document.getElementById('conv-swap-btn');
  const applyConverterBtn = document.getElementById('apply-converter-btn');

  const shortcutsBtn = document.getElementById('shortcuts-btn');
  const shortcutsModal = document.getElementById('shortcuts-modal');
  const closeShortcutsBtn = document.getElementById('close-shortcuts-btn');

  const expressionLine = document.getElementById('expression-line');
  const livePreview = document.getElementById('live-preview');
  const mainOutput = document.getElementById('main-output');
  const ejectedTapeContainer = document.getElementById('ejected-tape-container');

  const memoryIndicator = document.getElementById('memory-indicator');
  const modeIndicator = document.getElementById('mode-indicator');
  const liveClock = document.getElementById('live-clock');

  const particleCanvas = document.getElementById('particle-canvas');
  const ctx = particleCanvas.getContext('2d');

  // --- 2. State Variables ---
  let state = {
    expression: '',
    currentInput: '0',
    lastResult: null,
    isEvaluated: false,
    memory: 0,
    angleMode: 'DEG', // 'DEG' or 'RAD'
    soundEnabled: true,
    history: [],
    sciOpen: false,
  };

  // --- 3. Live Clock Update ---
  function updateClock() {
    const now = new Date();
    const hrs = String(now.getHours()).padStart(2, '0');
    const mins = String(now.getMinutes()).padStart(2, '0');
    liveClock.textContent = `${hrs}:${mins}`;
  }
  updateClock();
  setInterval(updateClock, 10000);

  // --- 4. Web Audio API Synthesizer ---
  let audioCtx = null;

  function initAudio() {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        audioCtx = new AudioContext();
      }
    }
  }

  function playTone(freq, type = 'sine', duration = 0.05, volume = 0.15) {
    if (!state.soundEnabled) return;
    try {
      initAudio();
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(volume, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (e) {
      console.warn('Audio synthesis failed:', e);
    }
  }

  function playClickSound(type = 'default') {
    if (type === 'num') playTone(440, 'sine', 0.04, 0.12);
    else if (type === 'op') playTone(600, 'triangle', 0.06, 0.18);
    else if (type === 'equals') {
      playTone(523.25, 'sine', 0.08, 0.2); // C5
      setTimeout(() => playTone(659.25, 'sine', 0.08, 0.2), 60); // E5
      setTimeout(() => playTone(783.99, 'sine', 0.12, 0.25), 120); // G5
    } else if (type === 'clear') playTone(220, 'sawtooth', 0.08, 0.15);
  }

  // Sound toggle button click
  soundToggleBtn.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    soundToggleBtn.innerHTML = state.soundEnabled ? 
      '<i class="fa-solid fa-volume-high"></i>' : 
      '<i class="fa-solid fa-volume-xmark"></i>';
    soundToggleBtn.classList.toggle('active', state.soundEnabled);
  });

  // --- 5. Theme Picker Handler ---
  themeMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    themeDropdown.classList.toggle('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!themePickerIsChild(e.target)) {
      themeDropdown.classList.add('hidden');
    }
  });

  function themePickerIsChild(target) {
    return themeMenuBtn.contains(target) || themeDropdown.contains(target);
  }

  const themeOptions = document.querySelectorAll('.theme-option');
  themeOptions.forEach(opt => {
    opt.addEventListener('click', () => {
      const themeVal = opt.getAttribute('data-theme-val');
      body.setAttribute('data-theme', themeVal);

      themeOptions.forEach(o => o.classList.remove('active'));
      opt.classList.add('active');
      themeDropdown.classList.add('hidden');

      // Clear any ejected tape if switching away from Instax
      playTone(800, 'sine', 0.05, 0.1);
    });
  });

  // Angle Unit Toggle (DEG / RAD)
  angleToggleBtn.addEventListener('click', () => {
    state.angleMode = state.angleMode === 'DEG' ? 'RAD' : 'DEG';
    angleToggleBtn.textContent = state.angleMode;
    playTone(500, 'sine', 0.04);
    updateLivePreview();
  });

  // Scientific Panel Toggle
  sciToggleBtn.addEventListener('click', () => {
    state.sciOpen = !state.sciOpen;
    scientificPanel.classList.toggle('hidden', !state.sciOpen);
    sciToggleBtn.classList.toggle('active', state.sciOpen);
    modeIndicator.textContent = state.sciOpen ? 'SCI' : 'STD';
    playTone(480, 'sine', 0.04);
  });

  // Memory buttons
  document.getElementById('memory-clear-btn').addEventListener('click', () => {
    state.memory = 0;
    memoryIndicator.classList.remove('active');
    playTone(300, 'sine', 0.05);
  });
  document.getElementById('memory-recall-btn').addEventListener('click', () => {
    appendInput(String(state.memory));
    playTone(440, 'sine', 0.05);
  });
  document.getElementById('memory-add-btn').addEventListener('click', () => {
    const val = parseFloat(mainOutput.textContent) || 0;
    state.memory += val;
    memoryIndicator.classList.add('active');
    playTone(500, 'sine', 0.05);
  });
  document.getElementById('memory-sub-btn').addEventListener('click', () => {
    const val = parseFloat(mainOutput.textContent) || 0;
    state.memory -= val;
    memoryIndicator.classList.add('active');
    playTone(500, 'sine', 0.05);
  });

  // --- 6. Math Expression Evaluator Engine ---
  function formatNumber(num) {
    if (isNaN(num)) return 'Error';
    if (!isFinite(num)) return 'Infinity';

    // Rounding floats to avoid floating precision artifacts like 0.1 + 0.2 = 0.30000000000000004
    const rounded = Math.round(num * 1e10) / 1e10;
    const str = String(rounded);
    if (str.length > 14) {
      return rounded.toExponential(6);
    }
    return str;
  }

  function evaluateExpression(exprStr) {
    if (!exprStr || exprStr.trim() === '') return '';

    try {
      let sanitized = exprStr
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/−/g, '-')
        .replace(/π/g, 'Math.PI')
        .replace(/\be\b/g, 'Math.E');

      // Handle trigonometric functions with DEG/RAD consideration
      const degToRadFactor = state.angleMode === 'DEG' ? '(Math.PI/180)*' : '';

      sanitized = sanitized.replace(/sin\(([^)]+)\)/g, (match, p1) => `Math.sin(${degToRadFactor}(${p1}))`);
      sanitized = sanitized.replace(/cos\(([^)]+)\)/g, (match, p1) => `Math.cos(${degToRadFactor}(${p1}))`);
      sanitized = sanitized.replace(/tan\(([^)]+)\)/g, (match, p1) => `Math.tan(${degToRadFactor}(${p1}))`);
      sanitized = sanitized.replace(/asin\(([^)]+)\)/g, (match, p1) => `(Math.asin(${p1}) ${state.angleMode === 'DEG' ? '* 180 / Math.PI' : ''})`);
      sanitized = sanitized.replace(/acos\(([^)]+)\)/g, (match, p1) => `(Math.acos(${p1}) ${state.angleMode === 'DEG' ? '* 180 / Math.PI' : ''})`);
      
      sanitized = sanitized.replace(/ln\(([^)]+)\)/g, 'Math.log($1)');
      sanitized = sanitized.replace(/log\(([^)]+)\)/g, 'Math.log10($1)');
      sanitized = sanitized.replace(/sqrt\(([^)]+)\)/g, 'Math.sqrt($1)');
      sanitized = sanitized.replace(/(\d+(\.\d+)?)\^(\d+(\.\d+)?)/g, 'Math.pow($1, $3)');

      // Handle percentage x% -> (x/100)
      sanitized = sanitized.replace(/(\d+(\.\d+)?)%/g, '($1/100)');

      // Factorial replacement n!
      sanitized = sanitized.replace(/(\d+)!/g, (match, n) => {
        let val = parseInt(n);
        if (val < 0) return 'NaN';
        let res = 1;
        for (let i = 2; i <= val; i++) res *= i;
        return res;
      });

      // Safe evaluation using Function
      const evalFunc = new Function(`"use strict"; return (${sanitized});`);
      const result = evalFunc();
      
      return result;
    } catch (err) {
      return null;
    }
  }

  function updateLivePreview() {
    if (state.expression.length === 0) {
      livePreview.textContent = '';
      return;
    }

    const res = evaluateExpression(state.expression);
    if (res !== null && !isNaN(res) && isFinite(res)) {
      livePreview.textContent = `= ${formatNumber(res)}`;
    } else {
      livePreview.textContent = '';
    }
  }

  function adjustDisplayFontSize() {
    const len = state.currentInput.length;
    const isMobile = window.innerWidth <= 480;
    const isTiny = window.innerWidth <= 360;
    
    let sizeRem;
    if (len > 22) {
      sizeRem = isTiny ? 0.95 : (isMobile ? 1.05 : 1.15);
    } else if (len > 16) {
      sizeRem = isTiny ? 1.1 : (isMobile ? 1.25 : 1.35);
    } else if (len > 12) {
      sizeRem = isTiny ? 1.35 : (isMobile ? 1.5 : 1.65);
    } else if (len > 8) {
      sizeRem = isTiny ? 1.6 : (isMobile ? 1.8 : 2.05);
    } else {
      sizeRem = isTiny ? 1.85 : (isMobile ? 2.2 : 2.55);
    }
    mainOutput.style.fontSize = `${sizeRem}rem`;
  }

  function updateDisplay() {
    expressionLine.textContent = state.expression;
    adjustDisplayFontSize();
    mainOutput.textContent = state.currentInput;
    updateLivePreview();

    // Auto-scroll expression and output containers to end so latest cursor/digits are always visible
    requestAnimationFrame(() => {
      if (expressionLine.parentElement) {
        expressionLine.parentElement.scrollLeft = expressionLine.parentElement.scrollWidth;
      }
      if (mainOutput.parentElement) {
        mainOutput.parentElement.scrollLeft = mainOutput.parentElement.scrollWidth;
      }
    });
  }

  window.addEventListener('resize', () => {
    adjustDisplayFontSize();
  });

  // --- 7. Keypad Inputs Handling ---
  function appendInput(val) {
    if (state.isEvaluated) {
      // If user starts typing number after evaluated result, clear expression
      if (!isNaN(val) || val === '.') {
        state.expression = '';
        state.currentInput = '';
      }
      state.isEvaluated = false;
    }

    if (state.currentInput === '0' && val !== '.') {
      state.currentInput = val;
    } else {
      state.currentInput += val;
    }

    state.expression += val;
    updateDisplay();
  }

  function appendOperator(op) {
    state.isEvaluated = false;
    
    const lastChar = state.expression.slice(-1);
    const operators = ['+', '-', '*', '/', '×', '÷', '−', '^', '%'];

    if (state.expression === '' && state.currentInput !== '0') {
      state.expression = state.currentInput + ' ' + op + ' ';
    } else if (operators.includes(lastChar)) {
      // Replace last operator
      state.expression = state.expression.slice(0, -1) + op;
    } else {
      state.expression += ' ' + op + ' ';
    }

    state.currentInput = op;
    updateDisplay();
  }

  function appendFunction(funcName) {
    if (state.isEvaluated) {
      state.expression = '';
      state.isEvaluated = false;
    }

    state.expression += `${funcName}(`;
    state.currentInput = `${funcName}(`;
    updateDisplay();
  }

  function clearAll() {
    state.expression = '';
    state.currentInput = '0';
    state.isEvaluated = false;
    livePreview.textContent = '';
    updateDisplay();
    playClickSound('clear');
  }

  function backspace() {
    if (state.isEvaluated) {
      clearAll();
      return;
    }

    if (state.expression.length > 0) {
      state.expression = state.expression.trimEnd().slice(0, -1);
    }
    
    if (state.currentInput.length > 1) {
      state.currentInput = state.currentInput.slice(0, -1);
    } else {
      state.currentInput = '0';
    }

    updateDisplay();
    playClickSound('num');
  }

  function toggleSign() {
    if (state.currentInput !== '0') {
      if (state.currentInput.startsWith('-')) {
        state.currentInput = state.currentInput.substring(1);
      } else {
        state.currentInput = '-' + state.currentInput;
      }
      // Re-build expression
      state.expression = state.currentInput;
      updateDisplay();
      playClickSound('num');
    }
  }

  function calculateResult() {
    if (state.expression.trim() === '') return;

    const res = evaluateExpression(state.expression);

    if (res === null || isNaN(res)) {
      state.currentInput = 'Error';
      mainOutput.textContent = 'Error';
      playTone(150, 'sawtooth', 0.2, 0.3);
      return;
    }

    const formattedRes = formatNumber(res);

    // Save to History
    const historyItem = {
      expression: state.expression,
      result: formattedRes,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };
    state.history.unshift(historyItem);
    renderHistory();

    // Eject Polaroid Ticket Animation
    ejectPolaroidTicket(historyItem);

    // Trigger celebration particles
    triggerParticles();

    state.lastResult = formattedRes;
    state.currentInput = formattedRes;
    state.expression = formattedRes;
    state.isEvaluated = true;

    updateDisplay();
    livePreview.textContent = '';
    playClickSound('equals');
  }

  // --- 8. Polaroid Ticket Ejection Animation ---
  function ejectPolaroidTicket(item) {
    ejectedTapeContainer.innerHTML = ''; // Clear previous

    const ticket = document.createElement('div');
    ticket.className = 'ejected-polaroid-ticket';
    ticket.innerHTML = `
      <div class="ticket-header">
        <span><i class="fa-solid fa-camera-retro"></i> InstaFilm Printout</span>
        <span>${item.timestamp}</span>
      </div>
      <div class="ticket-expr">${item.expression} =</div>
      <div class="ticket-res">${item.result}</div>
    `;

    ejectedTapeContainer.appendChild(ticket);
  }

  // --- 9. History Film Tape Panel Rendering ---
  function renderHistory() {
    if (state.history.length === 0) {
      historyList.innerHTML = `
        <div class="empty-history" id="empty-history-msg">
          <i class="fa-solid fa-film"></i>
          <p>No calculations print yet.</p>
          <span>Your results will print here as Instant Film receipts!</span>
        </div>`;
      return;
    }

    historyList.innerHTML = '';
    state.history.forEach((item, index) => {
      const el = document.createElement('div');
      el.className = 'history-item';
      el.innerHTML = `
        <div class="history-time">${item.timestamp}</div>
        <div class="history-expr">${item.expression} =</div>
        <div class="history-result">${item.result}</div>
      `;
      el.addEventListener('click', () => {
        state.expression = item.expression;
        state.currentInput = item.result;
        updateDisplay();
        historyPanel.classList.add('hidden');
        playClickSound('num');
      });
      historyList.appendChild(el);
    });
  }

  // History Panel Events
  historyToggleBtn.addEventListener('click', () => {
    historyPanel.classList.toggle('hidden');
    playTone(450, 'sine', 0.04);
  });
  closeHistoryBtn.addEventListener('click', () => {
    historyPanel.classList.add('hidden');
  });
  clearHistoryBtn.addEventListener('click', () => {
    state.history = [];
    renderHistory();
    ejectedTapeContainer.innerHTML = '';
    playClickSound('clear');
  });

  // --- 10. Keypad Button Click Delegation & Visual Ripple ---
  const calcButtons = document.querySelectorAll('.calc-btn');

  calcButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      createRipple(e, btn);
      const action = btn.getAttribute('data-action');
      const val = btn.getAttribute('data-val');

      switch (action) {
        case 'num':
          appendInput(val);
          playClickSound('num');
          break;
        case 'dot':
          appendInput('.');
          playClickSound('num');
          break;
        case 'op':
          appendOperator(val);
          playClickSound('op');
          break;
        case 'func':
          if (val === 'sqr') {
            state.expression += '^2';
            updateDisplay();
          } else if (val === 'recip') {
            state.expression += '1/(';
            updateDisplay();
          } else {
            appendFunction(val);
          }
          playClickSound('op');
          break;
        case 'const':
          appendInput(val === 'pi' ? 'π' : 'e');
          playClickSound('num');
          break;
        case 'insert':
          appendInput(val);
          playClickSound('num');
          break;
        case 'clear':
          clearAll();
          break;
        case 'backspace':
          backspace();
          break;
        case 'toggle-sign':
          toggleSign();
          break;
        case 'equals':
          calculateResult();
          break;
      }
    });
  });

  function createRipple(event, element) {
    const circle = document.createElement('span');
    const diameter = Math.max(element.clientWidth, element.clientHeight);
    const radius = diameter / 2;

    const rect = element.getBoundingClientRect();
    circle.style.width = circle.style.height = `${diameter}px`;
    circle.style.left = `${event.clientX - rect.left - radius}px`;
    circle.style.top = `${event.clientY - rect.top - radius}px`;
    circle.classList.add('ripple');

    const existingRipple = element.querySelector('.ripple');
    if (existingRipple) {
      existingRipple.remove();
    }

    element.appendChild(circle);
  }

  // --- 11. Unit Converter Engine ---
  const conversionData = {
    length: {
      units: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.34, yd: 0.9144, ft: 0.3048, in: 0.0254 },
      labels: { m: 'Meters (m)', km: 'Kilometers (km)', cm: 'Centimeters (cm)', mm: 'Millimeters (mm)', mi: 'Miles (mi)', yd: 'Yards (yd)', ft: 'Feet (ft)', in: 'Inches (in)' }
    },
    weight: {
      units: { kg: 1, g: 0.001, mg: 0.000001, lb: 0.453592, oz: 0.0283495 },
      labels: { kg: 'Kilograms (kg)', g: 'Grams (g)', mg: 'Milligrams (mg)', lb: 'Pounds (lb)', oz: 'Ounces (oz)' }
    },
    data: {
      units: { B: 1, KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776 },
      labels: { B: 'Bytes (B)', KB: 'Kilobytes (KB)', MB: 'Megabytes (MB)', GB: 'Gigabytes (GB)', TB: 'Terabytes (TB)' }
    },
    temperature: {
      labels: { C: 'Celsius (°C)', F: 'Fahrenheit (°F)', K: 'Kelvin (K)' }
    }
  };

  function populateConverterOptions() {
    const cat = converterCategory.value;
    convFromUnit.innerHTML = '';
    convToUnit.innerHTML = '';

    const labels = conversionData[cat].labels;
    const keys = Object.keys(labels);

    keys.forEach((key, idx) => {
      const opt1 = document.createElement('option');
      opt1.value = key;
      opt1.textContent = labels[key];
      convFromUnit.appendChild(opt1);

      const opt2 = document.createElement('option');
      opt2.value = key;
      opt2.textContent = labels[key];
      if (idx === 1) opt2.selected = true; // Select second unit by default
      convToUnit.appendChild(opt2);
    });

    performConversion();
  }

  function performConversion() {
    const cat = converterCategory.value;
    const fromVal = parseFloat(convFromVal.value) || 0;
    const fromUnit = convFromUnit.value;
    const toUnit = convToUnit.value;

    let res = 0;

    if (cat === 'temperature') {
      if (fromUnit === toUnit) res = fromVal;
      else if (fromUnit === 'C' && toUnit === 'F') res = (fromVal * 9/5) + 32;
      else if (fromUnit === 'C' && toUnit === 'K') res = fromVal + 273.15;
      else if (fromUnit === 'F' && toUnit === 'C') res = (fromVal - 32) * 5/9;
      else if (fromUnit === 'F' && toUnit === 'K') res = (fromVal - 32) * 5/9 + 273.15;
      else if (fromUnit === 'K' && toUnit === 'C') res = fromVal - 273.15;
      else if (fromUnit === 'K' && toUnit === 'F') res = (fromVal - 273.15) * 9/5 + 32;
    } else {
      const rates = conversionData[cat].units;
      const baseVal = fromVal * rates[fromUnit];
      res = baseVal / rates[toUnit];
    }

    convToVal.value = formatNumber(res);
  }

  converterCategory.addEventListener('change', populateConverterOptions);
  convFromVal.addEventListener('input', performConversion);
  convFromUnit.addEventListener('change', performConversion);
  convToUnit.addEventListener('change', performConversion);

  convSwapBtn.addEventListener('click', () => {
    const temp = convFromUnit.value;
    convFromUnit.value = convToUnit.value;
    convToUnit.value = temp;
    performConversion();
    playTone(550, 'sine', 0.04);
  });

  applyConverterBtn.addEventListener('click', () => {
    appendInput(convToVal.value);
    converterPanel.classList.add('hidden');
    playTone(500, 'sine', 0.05);
  });

  converterToggleBtn.addEventListener('click', () => {
    converterPanel.classList.toggle('hidden');
    playTone(450, 'sine', 0.04);
  });
  closeConverterBtn.addEventListener('click', () => {
    converterPanel.classList.add('hidden');
  });

  populateConverterOptions();

  // --- 12. Shortcuts Modal Handler ---
  shortcutsBtn.addEventListener('click', () => {
    shortcutsModal.classList.remove('hidden');
  });
  closeShortcutsBtn.addEventListener('click', () => {
    shortcutsModal.classList.add('hidden');
  });
  shortcutsModal.addEventListener('click', (e) => {
    if (e.target === shortcutsModal) {
      shortcutsModal.classList.add('hidden');
    }
  });

  // --- 13. Physical Keyboard Support ---
  document.addEventListener('keydown', (e) => {
    // Avoid triggering when focused inside converter inputs
    if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'SELECT') {
      return;
    }

    const key = e.key;

    if (!isNaN(key)) {
      appendInput(key);
      highlightBtn(key);
      playClickSound('num');
    } else if (key === '.') {
      appendInput('.');
      highlightBtn('.');
      playClickSound('num');
    } else if (['+', '-', '*', '/'].includes(key)) {
      let displayOp = key;
      if (key === '*') displayOp = '*';
      if (key === '/') displayOp = '/';
      appendOperator(displayOp);
      highlightBtn(key);
      playClickSound('op');
    } else if (key === 'Enter' || key === '=') {
      e.preventDefault();
      calculateResult();
      highlightBtn('=');
    } else if (key === 'Backspace') {
      backspace();
      highlightBtn('backspace');
    } else if (key === 'Escape') {
      clearAll();
      highlightBtn('AC');
    } else if (key === '%') {
      appendOperator('%');
      highlightBtn('%');
    } else if (key === '(' || key === ')') {
      appendInput(key);
    }
  });

  function highlightBtn(val) {
    const btn = Array.from(calcButtons).find(b => {
      return b.getAttribute('data-val') === val || 
             b.getAttribute('data-action') === val || 
             b.textContent.trim() === val;
    });
    if (btn) {
      btn.classList.add('pressed');
      setTimeout(() => btn.classList.remove('pressed'), 150);
    }
  }

  // --- 14. Particle Celebration Burst on Equals ---
  function resizeCanvas() {
    particleCanvas.width = window.innerWidth;
    particleCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  let particles = [];

  function triggerParticles() {
    particles = [];
    const colors = ['#ff3b77', '#ff7e30', '#8a23b1', '#00f3ff', '#ffffff'];
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;

    for (let i = 0; i < 40; i++) {
      particles.push({
        x: centerX,
        y: centerY,
        vx: (Math.random() - 0.5) * 12,
        vy: (Math.random() - 0.5) * 12 - 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: Math.random() * 6 + 3,
        alpha: 1,
        life: 0.94 + Math.random() * 0.04
      });
    }
    requestAnimationFrame(animateParticles);
  }

  function animateParticles() {
    ctx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
    let active = false;

    particles.forEach(p => {
      if (p.alpha > 0.01) {
        active = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.2; // Gravity
        p.alpha *= p.life;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });

    if (active) {
      requestAnimationFrame(animateParticles);
    } else {
      ctx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
    }
  }

  // Initial setup
  updateDisplay();
});
