import { connection } from 'next/server'
import { handleMusedGet, handleMusedPost } from '../handler'

export async function GET(
  request: Request,
  context: { params: Promise<{ action: string[] }> },
) {
  await connection()
  const { action } = await context.params
  return handleMusedGet(request, action.join('/'))
}

export async function POST(
  request: Request,
  context: { params: Promise<{ action: string[] }> },
) {
  await connection()
  const { action } = await context.params
  return handleMusedPost(request, action.join('/'))
}
