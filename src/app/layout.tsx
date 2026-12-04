import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const IS_ROME_ROOT = process.env.NEXT_PUBLIC_ROOT_WORLD === "rome";

export const metadata: Metadata = IS_ROME_ROOT
  ? {
      title: "Rome — City Simulations | Mused",
      description:
        "Walk the streets of Ancient, Imperial, and Medieval Rome from 700 BCE to 1420 CE, explore buildings and monuments, and talk with the people who lived there.",
    }
  : {
      title: "Villa Rustica in Silva — Roman Woodland Estate | Mused",
      description:
        "Interactive 3D Roman villa rustica in a sunlit woodland clearing with working estate courtyards, olive press, bakery, and household life.",
    };

const MUSED_ANALYTICS_BOOTSTRAP = `
(function () {
  var h = window.location.hostname.toLowerCase();
  if (h !== 'mused.com' && h !== 'www.mused.com' && !h.endsWith('.mused.com')) return;
  window.dataLayer = window.dataLayer || [];
  function gtag(){window.dataLayer.push(arguments);}
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('config', 'UA-36250260-17');
  var ga = document.createElement('script');
  ga.async = true;
  ga.src = 'https://www.googletagmanager.com/gtag/js?id=UA-36250260-17';
  document.head.appendChild(ga);

  !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug getPageViewId captureTraceFeedback captureTraceMetric".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
  window.posthog.init('phc_FMm2NQuoG206bgbJhjJQuD9IjkelM4SFyxMRNnpjasf', {
    api_host: 'https://us.i.posthog.com',
    person_profiles: 'identified_only',
  });
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="h-full">
        {children}
        <Script id="mused-analytics" strategy="afterInteractive">
          {MUSED_ANALYTICS_BOOTSTRAP}
        </Script>
      </body>
    </html>
  );
}
