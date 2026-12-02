import { handleMusedGet, handleMusedPost } from './handler'

export async function GET(request: Request) {
  return handleMusedGet(request, '')
}

export async function POST(request: Request) {
  return handleMusedPost(request, '')
}
