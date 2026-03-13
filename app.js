//Ability to change units
let currentUnit = "metric"; //Default is Celsius
let currentWeatherData = null;

// Map variables
let map, weatherTileLayer;
let activeLayer = 'clouds_new';

// Forecast variables
let forecastData = null;
let currentForecastDay = null;

//Set up API Key
const API_KEY = "dbd70e56a9c7c220a8fb2fb4fa1713d0";
const BASE_URL = "https://api.openweathermap.org/data/2.5/weather";
const FORECAST_URL = "https://api.openweathermap.org/data/2.5/forecast";

//Making sure the page is loaded
document.addEventListener('DOMContentLoaded', function () {
  const searchInput  = document.getElementById('cityInput');
  const searchButton = document.getElementById('getWeatherBtn');

  // Debounce fires 300ms after user stops typing
  const debouncedSuggest = debounce(async (query) => {
    const suggestions = await fetchCitySuggestions(query);
    renderDropdown(suggestions);
  }, 300);

  // Fire autocomplete as user types
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const query = searchInput.value.trim();
      if (query.length < 2) {
        document.getElementById('autocomplete-dropdown').classList.add('hidden');
        return;
      }
      debouncedSuggest(query);
    });

    // Allow pressing Enter
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const city = searchInput.value.trim();
        if (city) {
          getWeather(city);
          getForecast(city);
          searchInput.value = "";
        }
      }
    });
  }

  // Hide dropdown when outside click
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
      document.getElementById('autocomplete-dropdown').classList.add('hidden');
    }
  });

  // Search for city weather when button is clicked
  if (searchButton) {
    searchButton.addEventListener('click', () => {
      const city = searchInput.value.trim();
      if (city) {
        getWeather(city);
        getForecast(city);
        searchInput.value = "";
      } else {
        alert("Please enter a city name.");
      }
    });
  }

  // Auto-detect location on page load
  detectLocation();
});


// Debounce was new to me, but it helps delay the function happening every seconds
// and waits for the user to pause before firing the necessary functions (300 ms delay)
function debounce (fn, delay) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  }
}

async function fetchCitySuggestions(query) {
  if (query.length < 2) return [];
  try {
    const response = await fetch(
      `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=5&appid=${API_KEY}`
    );
    if (!response.ok) { 
      return [];
    }
    return await response.json();
  } catch (error){
    console.error("Autocomplete error:", error);
    return [];
  }
}

  function renderDropdown(suggestions){
    const dropdown = document.getElementById('autocomplete-dropdown');
    if (suggestions.length === 0){
      dropdown.classList.add('hidden');
      dropdown.innerHTML = '';
      return;
    }
    dropdown.innerHTML = suggestions.map((s, i) => {
      const label = s.state ? `${s.name}, ${s.state}, ${s.country}`: `${s.name}, ${s.country}`;
      return `<div class="dropdown-item" onclick="selectSuggestion(${i})">${label}</div>`;}).join('');
      dropdown._suggestions = suggestions;
      dropdown.classList.remove('hidden');
  }

  function selectSuggestion(index){
    const dropdown = document.getElementById('autocomplete-dropdown');
    const suggestion = dropdown._suggestions[index];
    const label = suggestion.state ? `${suggestion.name}, ${suggestion.state}, ${suggestion.country}` : `${suggestion.name}, ${suggestion.country}`;
    document.getElementById('cityInput').value = label;
    dropdown.classList.add('hidden');
    dropdown.innerHTML = '';

    getWeatherByCoords(suggestion.lat, suggestion.lon);
    getForecastByCoords(suggestion.lat, suggestion.lon);
  }

// Fetch weather by coordinates instead of city name which is
// used when user picks from the autocomplete dropdown
async function getWeatherByCoords(lat, lon) {
    const loadingEl = document.getElementById('loadingIndicator');
    const errorEl = document.getElementById('errorMessage');

    if (loadingEl) loadingEl.style.display = 'block';
    if (errorEl) errorEl.style.display = 'none';

    try {
        const response = await fetch(
            `${BASE_URL}?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`
        );
        if (!response.ok) {
          throw new Error("Could not fetch weather for this location.");
        }
        const data = await response.json();
        displayWeather(data);
        initMap(data.coord.lat, data.coord.lon);

    } catch (error) {
        if (errorEl) {
            errorEl.textContent = error.message;
            errorEl.style.display = 'block';
        }
    } finally {
        if (loadingEl) loadingEl.style.display = 'none';
    }
}

// Fetch forecast by coordinates instead of city name
async function getForecastByCoords(lat, lon) {
    try {
        const response = await fetch(
            `${FORECAST_URL}?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`
        );
        if (!response.ok) throw new Error("Forecast not available.");
        forecastData = await response.json();
        renderForecastTabs();
    } catch (error) {
        console.error("Forecast error:", error.message);
    }
}

document.addEventListener('DOMContentLoaded', function () {
  const searchInput = document.getElementById('cityInput');
  const searchButton = document.getElementById('getWeatherBtn');
  const debouncedFetch = debounce(async (query) => {
    const suggestions = await fetchCitySuggestions(query);
    renderDropdown(suggestions);
  }, 300);

  if (searchInput){
    searchInput.addEventListener('input', ()=> {
      const query = searchInput.value.trim();
      if (query.length < 2) {
        document.getElementById('autocomplete-dropdown').classList.add('hidden');
        return;
      }
      debouncedSuggest(query);
    });
  }
  document.addEventListener('click', (e) => {
    document.getElementById('autocomplete-dropdown').classList.add('hidden');
  });

  if (searchButton) {
    searchButton.addEventListener('click', () => {
      const city = searchInput.value.trim();
      if (city) {
        getWeather(city);
        getForecast(city);
        searchInput.value = "";
      } else {
        alert("Please enter a city name.");
      }
    });
  }
  if (searchInput) {
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const city = searchInput.value.trim();
        if (city) {
          getWeather(city);
          getForecast(city);
          searchInput.value = "";
        }
      }
    });
    detectLocation(); 
  }
});


/* MAP STUFF---------------------------------------------------*/

//Initialization of the map
function initMap(lat, lon) {
  if (map) {
    // Map already exists — just re-center it on the new city
    map.setView([lat, lon], 8);
    updateWeatherTile(activeLayer);
    return;
  }

  // First time — create the map
  // 8 is the zoom level that seems appropriate for city-level view
  map = L.map('weather-map').setView([lat, lon], 8);

  // Base map using OpenStreetMap tiles (free, no key needed)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 18,
  }).addTo(map);

  updateWeatherTile(activeLayer);
}

// Updating the layer as needed, removing the old one to prevent stacking
function updateWeatherTile(layerName) {
  if (weatherTileLayer) {
    map.removeLayer(weatherTileLayer);
  }
  const tileUrl = `https://tile.openweathermap.org/map/${layerName}/{z}/{x}/{y}.png?appid=${API_KEY}`;
  weatherTileLayer = L.tileLayer(tileUrl, {
    opacity: 0.6, //Good middleground for visibility
    maxZoom: 18,
  }).addTo(map);
  activeLayer = layerName;
}

// clickEvent is passed explicitly from the HTML button to avoid relying on the global
function setMapLayer(layerName, clickEvent) {
  //Check if the map has been created yet
  if (!map) return;

  updateWeatherTile(layerName);

  //Update button active states so the selected layer is highlighted
  document.querySelectorAll("#map-layer-controls button").forEach(btn => {
    btn.classList.remove('active');
  });
  if (clickEvent) clickEvent.target.classList.add('active');
}


/*----------END OF MAP STUFF---------------------------------------------*/

//Fetch weather data from the API
async function getWeather(city) {
  const loadingEl = document.getElementById('loadingIndicator');
  const errorEl = document.getElementById('errorMessage');

  // Show loading indicator and clear any previous errors before fetching
  if (loadingEl)loadingEl.style.display = 'block';
  if (errorEl)errorEl.style.display   = 'none';

  try {
    // Normalize input: remove spaces around commas so "Rome, WI, US" becomes "Rome,WI,US"
    const formattedCity = city.split(',').map(part => part.trim()).join(',');
    const response = await fetch(`${BASE_URL}?q=${formattedCity}&appid=${API_KEY}&units=metric`);
    if (!response.ok) {
      throw new Error("City not found. Check the spelling and try again.");
    }
    const data = await response.json();
    displayWeather(data);
    initMap(data.coord.lat, data.coord.lon);

  } catch (error) {
    // errorMessage div is hidden until an error occurs, then displays the message to the user
    if (errorEl) {
      errorEl.textContent = error.message;
      errorEl.style.display = 'block';
    }
  } finally {
    // Always hide the loading indicator when done, whether success or failure
    if (loadingEl) loadingEl.style.display = 'none';
  }
}

//Display weather information on the page
function displayWeather(data) {
  currentWeatherData = data; // Save for unit toggle so we don't need to re-fetch

  const { name, main, weather, wind } = data;

  document.getElementById('display-city').textContent = name;
  document.getElementById('display-icon').src = `https://openweathermap.org/img/wn/${weather[0].icon}@2x.png`;
  const desc = weather[0].description;
  document.getElementById('display-description').textContent = '(' + desc.charAt(0).toUpperCase() + desc.slice(1) + ')';
  document.getElementById('display-humidity').textContent = `${main.humidity}%`;
  document.getElementById('display-wind').textContent = `${(wind.speed * 3.6).toFixed(1)} km/h`;
  document.getElementById('display-pressure').textContent = `${main.pressure} hPa`;

  // Temperature is handled separately so the toggle can update it without rebuilding the whole card
  updateTemperatureDisplay();

  document.getElementById('single-result').classList.remove('hidden');
}

// Update temperature display based on current unit — called on load and on toggle
function updateTemperatureDisplay() {
  if (!currentWeatherData) return;
  const { main } = currentWeatherData;

  const convert = (c) => currentUnit === 'metric' ? c : (c * 9 / 5 + 32);
  const label   = currentUnit === 'metric' ? '°C' : '°F';

  document.getElementById('display-temp').textContent   = `${convert(main.temp).toFixed(1)} ${label}`;
  document.getElementById('display-feels').textContent  = `${convert(main.feels_like).toFixed(1)} ${label}`;
  document.getElementById('display-minmax').textContent = `${convert(main.temp_min).toFixed(1)}° / ${convert(main.temp_max).toFixed(1)}° ${label}`;

  // Update toggle button text to show what it will switch TO
  document.getElementById('unit-toggle').textContent = currentUnit === 'metric' ? 'Switch to °F' : 'Switch to °C';
}

//Change between Celsius and Fahrenheit
function toggleUnit() {
  currentUnit = currentUnit === 'metric' ? 'imperial' : 'metric';
  updateTemperatureDisplay();
  // Also re-render the forecast detail if a day is already selected
  if (currentForecastDay) renderForecastDetail(currentForecastDay);
}

/* FORECAST STUFF---------------------------------------------------*/

// Get 5-day forecast data from the API
// The /forecast endpoint returns 40 entries in 3-hour intervals
async function getForecast(city) {
  try {
    const formattedCity = city.split(',').map(part => part.trim()).join(',');
    const response = await fetch(`${FORECAST_URL}?q=${formattedCity}&appid=${API_KEY}&units=metric`);
    if (!response.ok) {
      throw new Error("Forecast not available.");
    }
    forecastData = await response.json();
    renderForecastTabs();
  } catch (error) {
    console.error("Forecast error:", error.message);
  }
}

// Group the 40 forecast entries by day and make a tab button for each
function renderForecastTabs() {
  const days = {};
  forecastData.list.forEach(entry => {
    const date = new Date(entry.dt * 1000);
    const key  = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    if (!days[key]) days[key] = [];
    days[key].push(entry);
  });

  const tabsEl = document.getElementById('forecast-tabs');
  tabsEl.innerHTML = '';

  Object.keys(days).forEach((day, i) => {
    const btn = document.createElement('button');
    btn.textContent = day;
    btn.onclick = () => {
      currentForecastDay = days[day];
      renderForecastDetail(days[day]);
      // Highlight the selected tab
      tabsEl.querySelectorAll('button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    };
    if (i === 0) btn.classList.add('active');
    tabsEl.appendChild(btn);
  });

  // Auto-select the first day on load
  const firstDay = Object.values(days)[0];
  currentForecastDay = firstDay;
  renderForecastDetail(firstDay);
}

// Average the entries for a given day and display the forecast detail panel
function renderForecastDetail(entries) {
  const avgTemp = entries.reduce((s, e) => s + e.main.temp, 0) / entries.length;
  const avgHumidity = entries.reduce((s, e) => s + e.main.humidity, 0) / entries.length;
  const maxTemp = Math.max(...entries.map(e => e.main.temp_max));
  const minTemp = Math.min(...entries.map(e => e.main.temp_min));

  // Use the middle entry of the day for the icon and description
  const middle = entries[Math.floor(entries.length / 2)];
  const raw = middle.weather[0].description;
  const description = raw.charAt(0).toUpperCase() + raw.slice(1);
  const icon = middle.weather[0].icon;

  const convert = (c) => currentUnit === 'metric' ? c.toFixed(1) : (c * 9 / 5 + 32).toFixed(1);
  const label = currentUnit === 'metric' ? '°C' : '°F';

  document.getElementById('forecast-detail').innerHTML = `
    <img src="https://openweathermap.org/img/wn/${icon}.png" alt="${description}">
    <span>${description}</span>
    <span>Avg Temp: ${convert(avgTemp)} ${label}</span>
    <span>Min / Max: ${convert(minTemp)}° / ${convert(maxTemp)}° ${label}</span>
    <span>Humidity: ${Math.round(avgHumidity)}%</span>
  `;

  renderHourlyStrip(entries);
}

// Render each 3-hour forecast entry for the selected day
function renderHourlyStrip(entries) {
  const strip = document.getElementById('hourly-strip');

  strip.innerHTML = entries.map(entry => {
    const time = new Date(entry.dt * 1000).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });

    const temp = currentUnit === 'metric' ? entry.main.temp.toFixed(1) + ' °C': (entry.main.temp * 9/5 + 32).toFixed(1) + ' °F';

    const desc = entry.weather[0].description;
    const capitalized = desc.charAt(0).toUpperCase() + desc.slice(1);
    const icon = entry.weather[0].icon;
    const humidity = entry.main.humidity;
    const wind = (entry.wind.speed * 3.6).toFixed(1);

    return `
      <div class="hourly-card">
        <div class="hourly-time">${time}</div>
        <img src="https://openweathermap.org/img/wn/${icon}.png" alt="${capitalized}">
        <div class="hourly-temp">${temp}</div>
        <div class="hourly-desc">${capitalized}</div>
        <div class="hourly-meta">${humidity}%</div>
        <div class="hourly-meta">${wind} km/h</div>
      </div>
    `;
  }).join('');
}


/*----------END OF FORECAST STUFF---------------------------------------------*/
 
