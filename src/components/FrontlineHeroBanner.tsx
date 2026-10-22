import React, { useEffect, useState } from 'react';
import { Calendar as CalendarIcon, ShieldCheck, Sun, Cloud, CloudRain, Wind, MapPin } from 'lucide-react';
import { useFarm } from '../context/FarmContext';

interface FrontlineHeroBannerProps {
  farmName?: string;
  userName?: string;
  roleBadgeText: string;
  roleBadgeColorClass?: string;
  theme?: 'emerald' | 'blue';
}

interface WeatherPillData {
  temp: number;
  condition: string;
  city: string;
  country: string;
  iconType: 'sun' | 'cloud' | 'rain' | 'wind';
}

export const FrontlineHeroBanner: React.FC<FrontlineHeroBannerProps> = ({
  farmName = 'Lula Farm',
  userName = 'Staff',
  roleBadgeText,
  roleBadgeColorClass = 'bg-emerald-600',
  theme = 'emerald',
}) => {
  const { user } = useFarm();

  // Determine county & country dynamically from farm profile with fallback to Mlolongo, Kenya
  const rawLocation = (user?.county || (user?.location ? user.location.split(',')[0] : '') || 'Mlolongo').trim();
  const resolvedCountry = (user?.country || (user?.location && user.location.includes(',') ? user.location.split(',')[1] : '') || 'Kenya').trim();
  const resolvedCounty = rawLocation || 'Mlolongo';

  const [weather, setWeather] = useState<WeatherPillData>({
    temp: 29,
    condition: 'Partly Cloudy',
    city: resolvedCounty,
    country: resolvedCountry,
    iconType: 'cloud',
  });

  useEffect(() => {
    let isMounted = true;
    async function fetchWeather() {
      try {
        let lat = -1.3733; // Mlolongo / Nairobi region fallback
        let lon = 36.9633;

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
          `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(
            4
          )}&longitude=${lon.toFixed(4)}&current=temperature_2m,weather_code&forecast_days=1`
        );
        if (res.ok) {
          const data = await res.json();
          const temp = Math.round(data?.current?.temperature_2m ?? 29);
          const code = data?.current?.weather_code ?? 2;
          let cond = 'Partly Cloudy';
          let icon: 'sun' | 'cloud' | 'rain' | 'wind' = 'cloud';
          if (code === 0) {
            cond = 'Clear Sky';
            icon = 'sun';
          } else if (code <= 3) {
            cond = 'Partly Cloudy';
            icon = 'cloud';
          } else if (code >= 51 && code <= 67) {
            cond = 'Rain Showers';
            icon = 'rain';
          } else if (code >= 71) {
            cond = 'Overcast';
            icon = 'cloud';
          }
          if (isMounted) {
            setWeather({
              temp,
              condition: cond,
              city: resolvedCounty,
              country: resolvedCountry,
              iconType: icon,
            });
          }
        }
      } catch {
        // preserve fallback
      }
    }
    fetchWeather();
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

  // Initials badge for the farm (e.g., "LU" for Lula Farm)
  const farmInitials = farmName
    .split(' ')
    .filter(Boolean)
    .map(w => w[0])
    .join('')
    .substring(0, 2)
    .toUpperCase() || 'LU';

  const accentColor = theme === 'blue' ? 'text-blue-400' : 'text-emerald-400';
  const barColor = theme === 'blue' ? 'bg-blue-400' : 'bg-emerald-400';
  const badgeBg = theme === 'blue' ? 'bg-blue-600' : 'bg-emerald-600';

  return (
    <div className="relative w-full rounded-3xl overflow-hidden border border-emerald-950/40 dark:border-emerald-900/40 shadow-xl bg-stone-900 min-h-[220px] sm:min-h-[250px] flex items-center">
      {/* Background Dynamic Hero Farm Panorama */}
      <img
        src="/images/goat_farm_panorama.jpg"
        alt="Farm Landscape"
        className="absolute inset-0 w-full h-full object-cover object-[center_35%] scale-[1.02]"
        onError={e => {
          // If image fails, hide image element so background gradient shows seamlessly
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
      {/* Rich dark pasture gradient overlay for supreme legibility */}
      <div className="absolute inset-0 bg-gradient-to-r from-stone-950/95 via-stone-950/80 to-stone-950/40 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-stone-950/90 via-transparent to-stone-950/30 pointer-events-none" />
      <div className="absolute inset-0 bg-[#0f241a]/30 mix-blend-multiply pointer-events-none" />

      {/* Hero Content */}
      <div className="relative z-10 w-full px-5 sm:px-8 py-6 sm:py-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        {/* Left Side: Brand Tag, Welcome Header, Slogan, Metadata */}
        <div className="space-y-2.5 max-w-xl">
          {/* Farm Brand Tag */}
          <div className="flex items-center gap-2">
            <span className={`w-6 h-1 ${barColor} rounded-full inline-block`} />
            <span className={`text-xs sm:text-sm font-bold uppercase tracking-wider ${accentColor}`}>
              {farmName}
            </span>
          </div>

          {/* Heading */}
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight leading-tight drop-shadow-md">
            Welcome back{userName ? `, ${userName}` : ''}!
          </h1>

          {/* Subtitle slogan */}
          <p className="text-xs sm:text-sm text-stone-200/90 font-medium max-w-lg leading-relaxed">
            Healthy goats, higher productivity, a sustainable future.
          </p>

          {/* Metadata Row: Date | Farm Badge | Role */}
          <div className="flex items-center gap-2.5 sm:gap-3 pt-2 text-xs text-stone-300 font-medium flex-wrap">
            <div className="flex items-center gap-1.5">
              <CalendarIcon className={`w-3.5 h-3.5 ${accentColor}`} />
              <span>{dateFormatted}</span>
            </div>

            <span className="text-stone-500 font-bold">|</span>

            <div className="flex items-center gap-1.5">
              <div
                className={`w-5 h-5 rounded-full ${badgeBg} text-white flex items-center justify-center font-bold text-[10px] shadow-xs`}
              >
                {farmInitials}
              </div>
              <span className="font-semibold text-stone-200">{farmName}</span>
            </div>

            <span className="text-stone-500 font-bold">|</span>

            <div className="flex items-center gap-1.5">
              <ShieldCheck className={`w-3.5 h-3.5 ${accentColor}`} />
              <span className="font-semibold text-stone-200">{roleBadgeText}</span>
            </div>
          </div>
        </div>

        {/* Right Side: Frosted Weather Capsule with Carousel Dots */}
        <div className="self-start md:self-center shrink-0">
          <div className="relative">
            <div className="flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3 rounded-2xl bg-stone-900/80 hover:bg-stone-900/95 backdrop-blur-md border border-emerald-500/35 shadow-xl text-white transition-all">
              {/* Weather Icon */}
              <div className="text-amber-300 shrink-0">
                {weather.iconType === 'sun' && <Sun className="w-6 h-6 sm:w-7 sm:h-7 animate-pulse" />}
                {weather.iconType === 'cloud' && <Cloud className="w-6 h-6 sm:w-7 sm:h-7" />}
                {weather.iconType === 'rain' && <CloudRain className="w-6 h-6 sm:w-7 sm:h-7" />}
                {weather.iconType === 'wind' && <Wind className="w-6 h-6 sm:w-7 sm:h-7" />}
              </div>

              {/* Temperature & Condition */}
              <div className="pr-3 border-r border-stone-700/80">
                <div className="text-xl sm:text-2xl font-bold font-mono leading-none">
                  {weather.temp}°C
                </div>
                <div className="text-[11px] sm:text-xs text-stone-300 mt-1 leading-tight font-medium">
                  {weather.condition}
                </div>
              </div>

              {/* Location */}
              <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                <MapPin className="w-4 h-4 shrink-0" />
                <div className="leading-tight">
                  <div className="font-semibold text-stone-100">{weather.city},</div>
                  <div className="text-stone-300 text-[11px]">{weather.country}</div>
                </div>
              </div>
            </div>

            {/* Carousel Dots at Bottom Right */}
            <div className="absolute -bottom-2 right-3 flex items-center gap-1 pointer-events-none">
              <span className="w-3.5 h-1 rounded-full bg-white/90 shadow-xs inline-block" />
              <span className="w-1 h-1 rounded-full bg-stone-500 inline-block" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
