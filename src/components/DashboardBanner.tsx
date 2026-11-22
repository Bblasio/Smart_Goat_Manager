import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  MapPin,
  ShieldCheck,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import { useFarm } from '../context/FarmContext';

interface DashboardBannerProps {
  farmName?: string;
  userName?: string;
  roleBadgeText: string;
  roleBadgeColorClass?: string;
  roleDescription: string;
}

interface DailyForecastItem {
  date: string;
  dayLabel: string;
  isToday: boolean;
  weatherCode: number;
  condition: string;
  tempMax: number;
  tempMin: number;
  precipitationProb: number;
  windSpeedMax: number;
  iconType: 'sun' | 'cloud-sun' | 'cloud' | 'rain' | 'thunder';
}

interface WeatherSummaryData {
  temp: number;
  condition: string;
  rainChanceToday: number;
  city: string;
  country: string;
  iconType: 'sun' | 'cloud-sun' | 'cloud' | 'rain' | 'thunder';
}

function getWeatherInfo(code: number): {
  condition: string;
  iconType: 'sun' | 'cloud-sun' | 'cloud' | 'rain' | 'thunder';
} {
  if (code === 0) return { condition: 'Clear sky', iconType: 'sun' };
  if (code === 1 || code === 2) return { condition: 'Partly cloudy', iconType: 'cloud-sun' };
  if (code === 3) return { condition: 'Overcast', iconType: 'cloud' };
  if (code >= 45 && code <= 48) return { condition: 'Foggy', iconType: 'cloud' };
  if (code >= 51 && code <= 67) return { condition: 'Rain showers', iconType: 'rain' };
  if (code >= 71 && code <= 77) return { condition: 'Light rain', iconType: 'rain' };
  if (code >= 80 && code <= 82) return { condition: 'Heavy rain', iconType: 'rain' };
  if (code >= 95 && code <= 99) return { condition: 'Thunderstorm', iconType: 'thunder' };
  return { condition: 'Partly cloudy', iconType: 'cloud-sun' };
}

function buildFallbackForecast(): DailyForecastItem[] {
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const today = new Date();
  return Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const isToday = i === 0;
    return {
      date: d.toISOString().slice(0, 10),
      dayLabel: isToday ? 'Today' : daysOfWeek[d.getDay()],
      isToday,
      weatherCode: 2,
      condition: i % 2 === 0 ? 'Partly cloudy' : 'Mainly sunny',
      tempMax: 26 + (i % 3),
      tempMin: 17 + (i % 2),
      precipitationProb: isToday ? 40 : 15 + i * 5,
      windSpeedMax: 10 + i,
      iconType: 'cloud-sun',
    };
  });
}

export const DashboardBanner: React.FC<DashboardBannerProps> = ({
  farmName = 'Lula Farm',
  userName = 'kipchoge',
  roleBadgeText,
  roleDescription,
}) => {
  const { user } = useFarm();

  // Determine county & country dynamically from farm profile
  const resolvedCounty = (user?.county || (user?.location ? user.location.split(',')[0] : 'Siaya')).trim();
  const resolvedCountry = (user?.country || 'Kenya').trim();

  const [weather, setWeather] = useState<WeatherSummaryData>({
    temp: 24,
    condition: 'Partly cloudy',
    rainChanceToday: 40,
    city: resolvedCounty,
    country: resolvedCountry,
    iconType: 'cloud-sun',
  });
  const [forecast, setForecast] = useState<DailyForecastItem[]>(() => buildFallbackForecast());
  const [showForecastModal, setShowForecastModal] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function fetchWeatherAndForecast() {
      try {
        let lat = 0.0607;
        let lon = 34.2882;

        if (resolvedCounty) {
          try {
            const geoRes = await fetch(
              `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
                resolvedCounty
              )}&count=1&language=en&format=json`
            );
            if (geoRes.ok) {
              const geoData = await geoRes.json();
              if (geoData?.results?.[0]) {
                lat = Number(geoData.results[0].latitude);
                lon = Number(geoData.results[0].longitude);
              }
            }
          } catch {
            // fallback coordinates
          }
        }

        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(
            4
          )}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=auto&forecast_days=7`
        );
        if (res.ok) {
          const data = await res.json();
          const temp = Math.round(data?.current?.temperature_2m ?? 24);
          const currentCode = data?.current?.weather_code ?? 2;
          const currentInfo = getWeatherInfo(currentCode);

          const daily = data?.daily;
          let todayRainProb = Math.round(daily?.precipitation_probability_max?.[0] ?? 20);
          let items: DailyForecastItem[] = buildFallbackForecast();

          if (daily && Array.isArray(daily.time)) {
            const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            const todayStr = new Date().toISOString().slice(0, 10);
            items = daily.time.map((dateStr: string, idx: number) => {
              const dateObj = new Date(`${dateStr}T12:00:00`);
              const dayName = daysOfWeek[dateObj.getDay()];
              const isToday = dateStr === todayStr || idx === 0;
              const code = daily.weather_code?.[idx] ?? 2;
              const { condition, iconType } = getWeatherInfo(code);
              return {
                date: dateStr,
                dayLabel: isToday ? 'Today' : dayName,
                isToday,
                weatherCode: code,
                condition,
                tempMax: Math.round(daily.temperature_2m_max?.[idx] ?? 28),
                tempMin: Math.round(daily.temperature_2m_min?.[idx] ?? 18),
                precipitationProb: Math.round(daily.precipitation_probability_max?.[idx] ?? 15),
                windSpeedMax: Math.round(daily.wind_speed_10m_max?.[idx] ?? 12),
                iconType,
              };
            });
            todayRainProb = items[0]?.precipitationProb ?? todayRainProb;
          }

          if (isMounted) {
            setWeather({
              temp,
              condition: currentInfo.condition,
              rainChanceToday: todayRainProb,
              city: resolvedCounty,
              country: resolvedCountry,
              iconType: currentInfo.iconType,
            });
            setForecast(items);
          }
        }
      } catch {
        // keep fallback
      }
    }
    fetchWeatherAndForecast();
    return () => {
      isMounted = false;
    };
  }, [resolvedCounty, resolvedCountry]);

  const dateFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const renderHeroWeatherIcon = (type: WeatherSummaryData['iconType']) => {
    if (type === 'sun') {
      return <Sun className="w-10 h-10 text-amber-400 fill-amber-400/90 drop-shadow-xs" />;
    }
    if (type === 'cloud-sun') {
      return (
        <div className="relative w-11 h-10 flex items-center justify-center">
          <Sun className="w-7 h-7 text-amber-400 fill-amber-400 absolute top-0 left-0.5" />
          <Cloud className="w-8 h-8 text-white fill-white absolute bottom-0 right-0 drop-shadow-xs" />
        </div>
      );
    }
    if (type === 'rain') {
      return <CloudRain className="w-10 h-10 text-sky-300 drop-shadow-xs" />;
    }
    if (type === 'thunder') {
      return <CloudLightning className="w-10 h-10 text-amber-300 drop-shadow-xs" />;
    }
    return <Cloud className="w-10 h-10 text-white fill-white/90 drop-shadow-xs" />;
  };

  const renderForecastIcon = (type: DailyForecastItem['iconType'], classNameStr: string) => {
    switch (type) {
      case 'sun':
        return <Sun className={`${classNameStr} text-amber-500`} />;
      case 'cloud-sun':
        return <CloudSun className={`${classNameStr} text-amber-400`} />;
      case 'cloud':
        return <Cloud className={`${classNameStr} text-stone-400`} />;
      case 'rain':
        return <CloudRain className={`${classNameStr} text-blue-500`} />;
      case 'thunder':
        return <CloudLightning className={`${classNameStr} text-indigo-500`} />;
      default:
        return <CloudSun className={`${classNameStr} text-amber-400`} />;
    }
  };

  return (
    <>
      <div className="relative w-full rounded-3xl overflow-hidden border border-white dark:border-stone-800 shadow-2xl bg-[#03261E] min-h-[220px] sm:min-h-[260px] md:min-h-[290px] flex items-center">
        {/* Background Hero Pasture Goats Panorama */}
        <img
          src="/images/goat_farm_panorama.jpg"
          alt="Lula Farm Goats"
          className="absolute inset-0 w-full h-full object-cover object-[center_35%] scale-[1.02]"
        />
        {/* Dark green vignette & readability gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#02231B]/95 via-[#04362B]/80 to-transparent sm:w-3/5 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#02231B]/90 via-transparent to-[#032D24]/35 pointer-events-none" />
        <div className="absolute inset-0 bg-emerald-950/25 mix-blend-multiply pointer-events-none" />

        {/* Content Container */}
        <div className="relative z-10 w-full px-6 sm:px-10 py-7 sm:py-9 flex flex-col md:flex-row md:items-center justify-between gap-6">
          {/* Left Side: Brand tag, Welcome heading, subtitle, metadata footer */}
          <div className="space-y-3 max-w-xl">
            {/* Farm Brand Tag */}
            <div className="flex items-center gap-2">
              <span className="w-6 h-1 bg-white rounded-full inline-block" />
              <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white">
                {farmName}
              </span>
            </div>

            {/* Heading */}
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight drop-shadow-md">
              Welcome back, {userName}!
            </h1>

            {/* Subtitle slogan */}
            <p className="text-sm sm:text-base text-stone-100 font-medium max-w-lg">
              Healthy goats, higher productivity, a sustainable future.
            </p>

            {/* Metadata pill row */}
            <div className="flex items-center gap-3 pt-3 text-xs sm:text-sm text-stone-100 font-medium flex-wrap">
              <div className="flex items-center gap-1.5">
                <CalendarIcon className="w-4 h-4 text-white" />
                <span>{dateFormatted}</span>
              </div>

              <span className="text-white/60 font-bold">|</span>

              <div className="flex items-center gap-1.5">
                <div className="w-4 h-4 sm:w-5 sm:h-5 rounded-full overflow-hidden bg-stone-900 border border-white/50 flex items-center justify-center">
                  <img
                    src="/icon.svg"
                    alt="Farm"
                    className="w-full h-full object-cover"
                  />
                </div>
                <span>{farmName}</span>
              </div>

              <span className="text-white/60 font-bold">|</span>

              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                <span>{roleDescription || roleBadgeText}</span>
              </div>
            </div>
          </div>

          {/* Right Side: Compact Translucent Weather Card with 7-Day Forecast Link */}
          <div className="self-start md:self-center shrink-0">
            <div className="rounded-2xl bg-[#0D2E16]/85 hover:bg-[#0D3419]/92 backdrop-blur-md border border-white/25 shadow-xl px-5 py-3.5 text-white transition-all min-w-[260px] sm:min-w-[285px]">
              <div className="flex items-center gap-4">
                {/* Weather Icon */}
                <div className="shrink-0">{renderHeroWeatherIcon(weather.iconType)}</div>

                {/* Vertical Divider */}
                <div className="w-px h-10 bg-white/30 shrink-0" />

                {/* Temperature */}
                <div className="text-3xl sm:text-[32px] font-semibold tracking-tight leading-none shrink-0">
                  {weather.temp}°C
                </div>

                {/* Condition & Rain Probability */}
                <div className="text-xs sm:text-sm leading-snug text-white/95">
                  <div className="font-medium">{weather.condition}</div>
                  <div className="text-white/85">{weather.rainChanceToday}% rain today</div>
                </div>
              </div>

              {/* View 7-day forecast trigger */}
              <div className="mt-2.5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowForecastModal(true)}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-white/95 hover:text-white underline underline-offset-4 decoration-white/70 hover:decoration-white transition-colors cursor-pointer"
                >
                  <span>View 7-day forecast</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 7-Day Weather Forecast Modal */}
      {showForecastModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          onClick={() => setShowForecastModal(false)}
        >
          <div
            className="w-full max-w-3xl bg-white dark:bg-[#131F1A] border border-stone-200 dark:border-stone-800 rounded-2xl shadow-2xl p-5 sm:p-6 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-200 dark:border-stone-800">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-white">
                  7-Day Weather Forecast
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0F6E56]" />
                  <span>
                    {weather.city}, {weather.country}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForecastModal(false)}
                aria-label="Close forecast"
                className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
              {forecast.map(item => (
                <div
                  key={item.date}
                  className={`flex flex-col items-center justify-between p-3 rounded-xl border text-center transition-colors ${
                    item.isToday
                      ? 'bg-emerald-50/90 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800'
                      : 'bg-stone-50/70 dark:bg-stone-900/50 border-stone-200/80 dark:border-stone-800'
                  }`}
                >
                  <div>
                    <span className="text-xs font-bold block text-stone-900 dark:text-white">
                      {item.dayLabel}
                    </span>
                    <span className="text-[10px] text-stone-500 dark:text-stone-400 block">
                      {new Date(`${item.date}T12:00:00`).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>

                  <div className="my-2">{renderForecastIcon(item.iconType, 'w-6 h-6')}</div>

                  <div className="flex items-center gap-1.5 font-mono text-xs">
                    <span className="font-bold text-stone-900 dark:text-white">{item.tempMax}°</span>
                    <span className="text-[11px] text-stone-400 dark:text-stone-500">{item.tempMin}°</span>
                  </div>

                  <span className="text-[10px] font-medium text-stone-600 dark:text-stone-400 mt-1 truncate max-w-full">
                    {item.condition}
                  </span>

                  <div className="w-full pt-2 mt-2 border-t border-stone-200/70 dark:border-stone-700/60 text-[10px] space-y-1 text-stone-600 dark:text-stone-400">
                    <div className="flex items-center justify-between gap-1">
                      <Droplets className="w-3 h-3 text-blue-500 shrink-0" />
                      <span>{item.precipitationProb}%</span>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <Wind className="w-3 h-3 text-stone-500 shrink-0" />
                      <span>{item.windSpeedMax} km/h</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
