import { createOgImage } from 'external/external_og_image'
import { OG_LIMIT, checkRateLimit, getClientIp } from 'external/external_rate_limit'
import { themeColors } from 'theme/theme_colors'
import { MAX_TITLE_LENGTH } from 'services/post_service'

export function GET(request: Request) {

  const { allowed, retryAfterSeconds } = checkRateLimit(
    `og:${getClientIp(request)}`,
    OG_LIMIT.limit,
    OG_LIMIT.windowMs
  )
  if (!allowed) {
    return new Response('Too many requests', {
      status: 429,
      headers: { 'Retry-After': String(retryAfterSeconds) },
    })
  }

  let url = new URL(request.url)
  let title = (url.searchParams.get('title') || 'Ryan Catullo').slice(0, MAX_TITLE_LENGTH)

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
    }
  )
}
