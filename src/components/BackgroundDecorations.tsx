import { CloudLightning, Fish, Flower, Flower2, Leaf, LeafyGreen, Rose, Snowflake, Sparkles, Sprout, Star, type LucideIcon } from 'lucide-react'
import type { AppTheme } from '../types'

type Species = 'rose' | 'lotus' | 'daisy' | 'cherry-blossom' | 'sunflower' | 'tulip' | 'orchid' | 'marigold'
type SceneName = 'wave' | 'mountain-far' | 'mountain-near' | 'river' | 'lightning'
type Decoration =
  | { kind: 'icon'; name: string; Icon: LucideIcon; size: number }
  | { kind: 'shape'; name: string; size: number }
  | { kind: 'scene'; name: SceneName }

const flowerSpecies: { name: Species; size: number }[] = [
  { name: 'rose', size: 27 },
  { name: 'lotus', size: 33 },
  { name: 'daisy', size: 23 },
  { name: 'cherry-blossom', size: 31 },
  { name: 'sunflower', size: 29 },
  { name: 'tulip', size: 34 },
  { name: 'orchid', size: 26 },
  { name: 'marigold', size: 30 },
]

const petalAngles = Array.from({ length: 12 }, (_, index) => index * 30)

function icons(name: string, choices: LucideIcon[], sizes: number[]): Decoration[] {
  return sizes.map((size, index) => ({ kind: 'icon', name, Icon: choices[index % choices.length], size }))
}

function shapes(name: string, sizes: number[]): Decoration[] {
  return sizes.map((size) => ({ kind: 'shape', name, size }))
}

function scenes(...names: SceneName[]): Decoration[] {
  return names.map((name) => ({ kind: 'scene', name }))
}

const themeEffects: Record<AppTheme, { effect: string; decorations: Decoration[] }> = {
  charcoal: {
    effect: 'thunderstorm',
    decorations: [
      ...icons('storm-cloud', [CloudLightning], [40, 34, 46]),
      ...shapes('rain-streak', [18, 22, 16, 24, 19]),
      ...scenes('lightning'),
    ],
  },
  arctic: { effect: 'snowfall', decorations: icons('snowflake', [Snowflake], [20, 25, 18, 23, 19, 26, 17, 22]) },
  ocean: {
    effect: 'ocean-life',
    decorations: [
      ...scenes('wave', 'wave', 'wave'),
      ...icons('ocean-fish', [Fish], [27, 22, 31]),
      ...shapes('bubble', [15, 21]),
    ],
  },
  forest: {
    effect: 'mountain-river',
    decorations: [
      ...scenes('mountain-far', 'mountain-near', 'river'),
      ...icons('forest-leaf', [Leaf, LeafyGreen], [26, 22, 29, 25, 24]),
    ],
  },
  violet: { effect: 'starlight', decorations: icons('star', [Star, Sparkles], [22, 17, 27, 19, 24, 16, 21, 28]) },
  sunset: { effect: 'autumn', decorations: icons('autumn-leaf', [Leaf, LeafyGreen], [30, 24, 35, 27, 22, 32, 25, 29]) },
  rose: { effect: 'petals', decorations: [] },
  amber: { effect: 'embers', decorations: shapes('ember', [7, 10, 6, 9, 5, 8, 11, 6]) },
  midnight: {
    effect: 'shooting-stars',
    decorations: [
      ...icons('shooting-star', [Star], [22, 18, 25, 20]),
      ...shapes('shooting-trail', [42, 34, 48, 38]),
    ],
  },
  lime: { effect: 'sprouts', decorations: icons('sprout', [Sprout, Leaf, LeafyGreen], [28, 24, 32, 22, 30, 26, 34, 23]) },
}

function SceneGlyph({ name }: { name: SceneName }) {
  const className = `theme-decoration theme-decoration--${name}`

  if (name === 'lightning') {
    return (
      <svg className={className} viewBox="0 0 120 300" preserveAspectRatio="none" fill="none">
        <path className="lightning-glow" d="m75 5-48 114 37-8-28 91 73-122-43 11 31-86Z" />
        <path className="lightning-core" d="m75 5-48 114 37-8-28 91 73-122-43 11 31-86Z" />
        <path className="lightning-branch" d="m48 104-31 34 27-4m36-31 31 19-25-3" />
      </svg>
    )
  }

  if (name === 'wave') {
    return (
      <svg className={className} viewBox="0 0 320 90" preserveAspectRatio="none" fill="none">
        <path d="M-20 31c38-25 70-25 108 0s70 25 108 0 70-25 108 0 70 25 108 0" />
        <path d="M-20 59c38-25 70-25 108 0s70 25 108 0 70-25 108 0 70 25 108 0" />
      </svg>
    )
  }

  if (name === 'river') {
    return (
      <svg className={className} viewBox="0 0 1440 140" preserveAspectRatio="none" fill="none">
        <path className="river-bed" d="M-40 28c180 112 292-61 474 17s264 91 431 12 300-91 615 10" />
        <path className="river-current" d="M-40 28c180 112 292-61 474 17s264 91 431 12 300-91 615 10" />
      </svg>
    )
  }

  const farLayer = name === 'mountain-far'
  return (
    <svg className={className} viewBox="0 0 640 180" preserveAspectRatio="none">
      {farLayer
        ? <path d="M0 180V122l70-66 42 48 70-79 76 94 58-53 67 62 74-84 103 99 40-48 40 39v46Z" />
        : <path d="M0 180v-75l84-54 76 69 78-54 112 79 84-102 85 77 80-68 41 63v65Z" />}
    </svg>
  )
}

function FlowerGlyph({ name, size }: { name: Species; size: number }) {
  const className = `floating-flower floating-flower--${name}`

  if (name === 'rose') return <Rose className={className} size={size} strokeWidth={1.8} />
  if (name === 'lotus') return <Flower2 className={className} size={size} strokeWidth={1.8} />
  if (name === 'daisy') return <Flower className={className} size={size} strokeWidth={1.8} />

  if (name === 'cherry-blossom') {
    return (
      <svg className={className} width={size} height={size} viewBox="0 0 48 48" fill="none">
        {[0, 72, 144, 216, 288].map((angle) => (
          <ellipse key={angle} cx="24" cy="14" rx="5.2" ry="7.5" fill="currentColor" transform={`rotate(${angle} 24 24)`} />
        ))}
        <circle cx="24" cy="24" r="4.3" fill="var(--flower-center)" />
        <path d="M24 29v13m0-7c-5-4-8-3-10-3m10 5c4-5 7-4 10-4" stroke="var(--flower-stem)" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    )
  }

  if (name === 'sunflower' || name === 'marigold') {
    const angles = name === 'sunflower' ? petalAngles : petalAngles.map((angle) => angle + 15)
    return (
      <svg className={className} width={size} height={size} viewBox="0 0 48 48" fill="none">
        <g fill="currentColor">
          {angles.map((angle) => (
            <ellipse key={angle} cx="24" cy="10" rx={name === 'sunflower' ? 3.2 : 2.7} ry="7" transform={`rotate(${angle} 24 24)`} />
          ))}
        </g>
        <circle cx="24" cy="24" r={name === 'sunflower' ? 8 : 7} fill="var(--flower-center)" />
        <path d="M24 32v11m0-6c-5-5-9-4-11-4 3 5 6 7 11 7m0-3c5-5 9-4 11-4-3 5-6 7-11 7" stroke="var(--flower-stem)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }

  if (name === 'tulip') {
    return (
      <svg className={className} width={size} height={size} viewBox="0 0 48 48" fill="none">
        <path d="M11 21c0-7 5-11 9-15l4 9 4-9c5 4 9 8 9 15 0 6-6 10-13 10s-13-4-13-10Z" fill="currentColor" />
        <path d="M24 30v13m0-7c-5-5-9-4-11-4 3 5 6 7 11 7m0-3c5-5 9-4 11-4-3 5-6 7-11 7" stroke="var(--flower-stem)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }

  return (
    <svg className={className} width={size} height={size} viewBox="0 0 48 48" fill="none">
      <path d="M24 25C12 23 10 16 15 12c4-3 8 1 9 8 1-10 6-14 11-10 5 5 1 12-11 15Z" fill="currentColor" />
      <path d="M24 25c-9-9-17-8-17-2 0 5 7 8 17 6 10 2 17-1 17-6 0-6-8-7-17 2Z" fill="currentColor" />
      <circle cx="24" cy="24" r="4" fill="var(--flower-center)" />
      <path d="M24 29v13m0-7c-5-4-8-3-10-3m10 5c4-5 7-4 10-4" stroke="var(--flower-stem)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

export default function BackgroundDecorations({ theme }: { theme: AppTheme }) {
  const { effect, decorations } = themeEffects[theme]

  return (
    <div className="background-decorations" data-effect={effect} aria-hidden="true">
      {theme === 'rose'
        ? flowerSpecies.map(({ name, size }) => <FlowerGlyph key={name} name={name} size={size} />)
        : decorations.map((decoration, index) => {
          const className = `theme-decoration theme-decoration--${decoration.name}`
          if (decoration.kind === 'scene') {
            return <SceneGlyph key={`${decoration.name}-${index}`} name={decoration.name} />
          }
          if (decoration.kind === 'shape') {
            const width = decoration.name === 'rain-streak' ? 1.5 : decoration.size
            const height = decoration.name === 'shooting-trail' ? 2 : decoration.size
            return <span key={`${decoration.name}-${index}`} className={className} style={{ width, height }} />
          }
          const Icon = decoration.Icon
          return <Icon key={`${decoration.name}-${index}`} className={className} size={decoration.size} strokeWidth={1.8} />
        })}
    </div>
  )
}
