import React, { useEffect, useState } from 'react';
import { Calendar as CalendarIcon, ShieldCheck, Sun, Cloud, CloudRain, Wind, MapPin } from 'lucide-react';
import { useFarm } from '../context/FarmContext';

interface DashboardBannerProps {
  farmName?: string;
  userName?: string;
  roleBadgeText: string;
  roleBadgeColorClass?: string;
  roleDescription: string;
}

interface WeatherPillData {
  temp: number;
  condition: string;
  city: string;
  country: string;
  iconType: 'sun' | 'cloud' | 'rain' | 'wind';
}

export const DashboardBanner: React.FC<DashboardBannerProps> = ({
  farmName = 'Lula Farm',
  userName = 'kipchoge',
  roleBadgeText,
  roleBadgeColorClass = 'bg-emerald-600',
  roleDescription,
}) => {
  const { user } = useFarm();

  // Determine county & country dynamically from farm profile
  const resolvedCounty = (user?.county || (user?.location ? user.location.split(',')[0] : 'Siaya')).trim();
  const resolvedCountry = (user?.country || 'Kenya').trim();

  const [weather, setWeather] = useState<WeatherPillData>({
    temp: 23,
    condition: 'Partly Cloudy',
    city: resolvedCounty,
    country: resolvedCountry,
    iconType: 'cloud',
  });

  useEffect(() => {
    let isMounted = true;
    async function fetchWeather() {
      try {
        let lat = 0.0607;
        let lon = 34.2882;

        if (resolvedCounty) {
          try {
            const geoRes = await fetch(
              `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(resolvedCounty)}&count=1&language=en&format=json`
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
          `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&current=temperature_2m,weather_code&forecast_days=1`
        );
        if (res.ok) {
          const data = await res.json();
          const temp = Math.round(data?.current?.temperature_2m ?? 23);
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
        // fallback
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

  return (
    <div className="relative w-full rounded-3xl overflow-hidden border border-white dark:border-stone-800 shadow-2xl bg-[#03261E] min-h-[220px] sm:min-h-[260px] md:min-h-[290px] flex items-center">
      {/* Background Hero Isle of Man / Pasture Goats Panorama */}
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

        {/* Right Side: Floating Frosted Weather Capsule */}
        <div className="self-start md:self-center shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-4 px-3.5 sm:px-5 py-2.5 sm:py-3.5 rounded-2xl bg-[#03261E]/85 hover:bg-[#032D24]/95 backdrop-blur-md border border-white/15 shadow-xl text-white transition-all">
            {/* Weather icon */}
            <div className="text-amber-300">
              {weather.iconType === 'sun' && <Sun className="w-5 h-5 sm:w-7 sm:h-7" />}
              {weather.iconType === 'cloud' && <Cloud className="w-5 h-5 sm:w-7 sm:h-7" />}
              {weather.iconType === 'rain' && <CloudRain className="w-5 h-5 sm:w-7 sm:h-7" />}
              {weather.iconType === 'wind' && <Wind className="w-5 h-5 sm:w-7 sm:h-7" />}
            </div>

            {/* Temperature & Condition */}
            <div className="pr-3 border-r border-white">
              <div className="text-xl sm:text-2xl font-bold font-mono leading-none">
                {weather.temp}°C
              </div>
              <div className="text-xs text-stone-200 mt-1 leading-tight font-medium">
                {weather.condition}
              </div>
            </div>

            {/* Location: County & Country from farm profile */}
            <div className="flex items-center gap-1.5 text-xs text-white">
              <MapPin className="w-4 h-4 shrink-0" />
              <div className="leading-tight">
                <div className="font-semibold text-white">{weather.city},</div>
                <div className="text-stone-200">{weather.country}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
