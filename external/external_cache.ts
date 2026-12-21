import { revalidatePath } from 'next/cache'
import { writeError } from 'external/external_logger'

export function revalidatePaths(paths: string[]): void {
  paths.forEach((path) => {
    try {
      revalidatePath(path)
    } catch (error) {
      writeError('revalidate_failed', error, { path })
    }
  })
}
