import { tw } from '../lib/tailwindStyles'
type Props = { size?: number; className?: string }

export default function BrandMark({ size = 22, className }: Props) {
  return (
    <svg
      className={tw(className)}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M8 9C12 17 16 23 20 31C24 23 28 17 32 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8 9C15 10 18 14 20 20C22 14 25 10 32 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12 17C7 15 5 18 7 21C10 23 13 21 15 19M28 17C33 15 35 18 33 21C30 23 27 21 25 19" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M15 25C10 24 9 28 12 30C15 31 18 28 19 26M25 25C30 24 31 28 28 30C25 31 22 28 21 26" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="20" cy="7.5" r="2.2" fill="currentColor" />
      <circle cx="20" cy="20" r="2" fill="currentColor" />
      <path d="M20 31V35" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
