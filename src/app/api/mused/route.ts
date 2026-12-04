import { connection } from 'next/server'
import { handleMusedGet, handleMusedPost } from './handler'

export async function GET(request: Request) {
  await connection()
  return handleMusedGet(request, '')
}

export async function POST(request: Request) {
  await connection()
  return handleMusedPost(request, '')
}
