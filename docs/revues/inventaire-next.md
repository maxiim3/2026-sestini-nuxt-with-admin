# Inventaire ast-grep — sestini-pizza-2023

## Compteurs globaux (app, components, lib, hors new*/evenements)
- **useEffect** : 58 occurrences
- **useState** : 8 occurrences
- **motion** : 31 occurrences
- **posthog.capture** : 30 occurrences
- **process.env** : 8 occurrences

## Événements PostHog (capture & props event)
lib/phone.ts:24:   posthog.capture("call_clicked", {placement})
components/molecule/ShareButton.tsx:21:         posthog.capture("site_shared")
lib/maps.ts:18:   posthog.capture("maps_clicked", city ? {placement, city} : {placement})
app/la-carte/LaCarteService.tsx:139:                     posthog.capture("menu_category_selected", {category: cat})
app/la-carte/LaCarteService.tsx:179:                              posthog.capture("menu_filter_toggled", {
app/la-carte/LaCarteService.tsx:193:                           posthog.capture("menu_filter_toggled", {
app/la-carte/LaCarteService.tsx:206:                           posthog.capture("menu_filter_toggled", {
app/la-carte/LaCarteService.tsx:219:                           posthog.capture("menu_filter_toggled", {
app/la-carte/LaCarteService.tsx:232:                           posthog.capture("menu_filter_toggled", {
app/nous-trouver/DaySelectorService.tsx:72:                     posthog.capture("location_day_selected", {
app/(home-page-components)/HomeCta.client.tsx:61:      if (event) posthog.capture(event, {placement, ...properties})
app/(home-page-components)/HomeCta.client.tsx:123:         onClick={() => posthog.capture(event, {placement})}
app/(home-page-components)/welcome-modal.client.tsx:274:                  onClick={() => posthog.capture("menu_cta_clicked", {destination: "la-carte"})}>
app/(home-page-components)/welcome-modal.client.tsx:293:                     posthog.capture("menu_cta_clicked", {destination: "nous-trouver"})
app/page.tsx:70:                        event={"home_where_clicked"}
app/page.tsx:79:                        event={"home_menu_clicked"}
app/page.tsx:127:                        event={"home_where_clicked"}
app/(home-page-components)/HowToOrderSection.tsx:55:                  event={"home_menu_clicked"}
app/(home-page-components)/TonightSection.client.tsx:75:                     event={"home_directions_clicked"}
app/(home-page-components)/TonightSection.client.tsx:93:                           event={"home_planning_day_clicked"}
app/(home-page-components)/MobileCallBar.client.tsx:31:            event={"home_call_clicked"}
app/(home-page-components)/MobileCallBar.client.tsx:42:            event={"home_where_clicked"}

## Variables d'environnement (process.env)
app/PostHogAnalytics.tsx:5:const posthogProjectToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
app/PostHogAnalytics.tsx:6:const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST
app/PostHogAnalytics.tsx:31:                  if (process.env.NODE_ENV === "development") {
app/PostHogAnalytics.tsx:40:            if (process.env.NODE_ENV === "development") {
app/layout.tsx:79:            {process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS ? (
app/layout.tsx:80:               <GoogleAnalytics ga_id={process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS} />
app/nous-trouver/DaySelectorService.tsx:164:const APIKEY = process.env.NEXT_PUBLIC_API_KEY
app/(home-page-components)/GoogleReviewSection.tsx:11:   const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${process.env.PLACE_ID}&fields=reviews&key=${process.env.API_KEY}&language=fr`

## Imports next/* et react-icons/*
app/not-found.tsx:1:import Link from "next/link"
components/molecule/Header.tsx:6:import Link from "next/link"
components/molecule/Header.tsx:7:import {usePathname} from "next/navigation"
lib/Icons.tsx:11:} from "react-icons/ai"
lib/Icons.tsx:12:import {BiSolidDrink, BiSolidPizza} from "react-icons/bi"
lib/Icons.tsx:13:import {BsClock, BsSunFill} from "react-icons/bs"
lib/Icons.tsx:14:import {CiMenuKebab, CiPizza } from "react-icons/ci"
lib/Icons.tsx:15:import {FaPizzaSlice, FaWineGlassAlt, FaStar, FaInfoCircle} from "react-icons/fa"
lib/Icons.tsx:16:import {FaCow} from "react-icons/fa6"
lib/Icons.tsx:17:import {GiIceCreamScoop, GiTomato} from "react-icons/gi"
lib/Icons.tsx:18:import {ImFacebook2, ImLocation} from "react-icons/im"
lib/Icons.tsx:19:import {IoMdIceCream, IoIosAddCircle} from "react-icons/io"
lib/Icons.tsx:20:import {MdNewReleases, MdNightlight, MdRestaurant, MdTouchApp} from "react-icons/md"
lib/Icons.tsx:21:import {SiNextdotjs, SiReact, SiTailwindcss, SiVercel} from "react-icons/si"
components/molecule/EventActionLink.client.tsx:3:import Link from "next/link"
components/molecule/Footer.tsx:8:import Link from "next/link"
app/GoogleAnalytics.tsx:3:import Script from "next/script"
components/molecule/TonightBanner.client.tsx:13:import Link from "next/link"
components/molecule/TonightBanner.client.tsx:15:import {AiFillPhone} from "react-icons/ai"
components/molecule/TonightBanner.client.tsx:16:import {MdDirections} from "react-icons/md"
components/icons/TouchIcon.tsx:1:import {MdTouchApp} from "react-icons/md"
components/atoms/SocialLinks.tsx:6:import Link from "next/link"
components/icons/DessertIcon.tsx:1:import {GiIceCreamScoop} from "react-icons/gi"
app/(home-page-components)/MobileCallBar.client.tsx:7:import {AiFillPhone} from "react-icons/ai"
components/icons/VercelIcon.tsx:1:import {SiVercel} from "react-icons/si"
app/(home-page-components)/welcome-modal.client.tsx:8:import {AiFillPhone} from "react-icons/ai"
app/(home-page-components)/welcome-modal.client.tsx:11:import Image from "next/image"
app/(home-page-components)/welcome-modal.client.tsx:12:import Link from "next/link"
components/icons/InfoIcon.tsx:1:import {FaInfoCircle} from "react-icons/fa"
app/(home-page-components)/GoogleReviewSection.tsx:4:import Image from "next/image"
app/(home-page-components)/GoogleReviewSection.tsx:5:import Link from "next/link"
app/(home-page-components)/GoogleReviewSection.tsx:6:import {notFound} from "next/navigation"
components/icons/TomatoIcon.tsx:1:import {GiTomato} from "react-icons/gi"
components/icons/ReactIcon.tsx:1:import {SiReact} from "react-icons/si"
components/icons/DrinkIcon.tsx:1:import {FaWineGlassAlt} from "react-icons/fa"
app/(home-page-components)/TonightSection.client.tsx:7:import Link from "next/link"
app/(home-page-components)/TonightSection.client.tsx:9:import {MdDirections} from "react-icons/md"
components/icons/AddIcon.tsx:1:import {IoIosAddCircle} from "react-icons/io"
components/icons/StarIcon.tsx:1:import {AiFillStar} from "react-icons/ai"
components/icons/StarIcon.tsx:2:import {AiOutlineStar} from "react-icons/ai"
components/icons/ClockIcon.tsx:1:import {BsClock} from "react-icons/bs"
components/icons/CloseFullIcon.tsx:1:import {AiFillCloseCircle} from "react-icons/ai"
app/(home-page-components)/HomeCta.client.tsx:6:import Link from "next/link"
app/(home-page-components)/HomeCta.client.tsx:9:import {AiFillPhone} from "react-icons/ai"
components/icons/SpecialStarIcon.tsx:1:import {FaStar} from "react-icons/fa"
components/icons/LocationIcon.tsx:1:import {ImLocation} from "react-icons/im"
app/(home-page-components)/HowToOrderSection.tsx:5:import {AiFillPhone} from "react-icons/ai"
components/icons/FoodIcon.tsx:1:import {MdRestaurant} from "react-icons/md"
components/icons/Pizza2Icon.tsx:1:import {FaPizzaSlice} from "react-icons/fa"
components/icons/TailwindIcon.tsx:1:import {SiTailwindcss} from "react-icons/si"
components/icons/FacebookIcon.tsx:1:import {ImFacebook2} from "react-icons/im"
components/icons/CowIcon.tsx:1:import {FaCow} from "react-icons/fa6"
components/icons/InstagramIcon.tsx:1:import {AiFillInstagram} from "react-icons/ai"
components/icons/EyeIcon.tsx:1:import {AiFillEye} from "react-icons/ai"
components/icons/EyeIcon.tsx:2:import {AiFillEyeInvisible} from "react-icons/ai"
components/icons/NextJsIcon.tsx:1:import {SiNextdotjs} from "react-icons/si"
app/fonts.ts:1:import { Inter, Cinzel, Cinzel_Decorative } from "next/font/google"
app/[city]/page.tsx:16:import Link from "next/link"
app/[city]/page.tsx:17:import {notFound} from "next/navigation"
app/[city]/page.tsx:19:import {MdDirections} from "react-icons/md"
app/nous-trouver/DaySelectorService.tsx:15:import {useRouter, useSearchParams} from "next/navigation"
components/icons/BangIcon.tsx:1:import {MdNewReleases} from "react-icons/md"
