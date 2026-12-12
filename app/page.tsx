import App from '../src/App'

type Props = {
  searchParams: Promise<{ authError?: string | string[] }>
}

export default async function Page({ searchParams }: Props) {
  const query = await searchParams
  const authError = typeof query.authError === 'string' ? query.authError : undefined
  return <App initialAuthError={authError} />
}
