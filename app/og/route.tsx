import { createOgImage } from 'external/external_og_image'
import { OG_LIMIT, checkRateLimit, getClientIp } from 'external/external_rate_limit'
import { themeColors } from 'theme/theme_colors'
import { validateOgTitle } from 'services/og_service'
import { ValidationError } from 'services/service_errors'

export function GET(request: Request) {

  const { allowed, retryAfterSeconds } = checkRateLimit(
    `og:${getClientIp(request)}`,
    OG_LIMIT.limit,
    OG_LIMIT.windowMs
  )
  if (!allowed) {
    return new Response('Too many requests', {
      status: 429,
      headers: {
        'Retry-After': String(retryAfterSeconds),
        'Cache-Control': 'private, no-store',
      },
    })
  }

  let title: string
  try {
    title = validateOgTitle(new URL(request.url).searchParams)
  } catch (err) {
    if (err instanceof ValidationError) {
      return new Response('Invalid request', {
        status: 400,
        headers: { 'Cache-Control': 'private, no-store' },
      })
    }
    throw err
  }

  return createOgImage(
    (
      <div tw="flex flex-col w-full h-full items-center justify-center" style={{ backgroundColor: themeColors.surface }}>
        <div tw="flex flex-col md:flex-row w-full py-12 px-4 md:items-center justify-between p-8">
          <h2 tw="flex flex-col text-4xl font-bold tracking-tight text-left">
            {title}
          </h2>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        'Cache-Control':
          'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
      },
    }
  )
}
