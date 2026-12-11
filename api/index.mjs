// Vercel Function: toda requisição /api/* cai aqui (ver rewrites no vercel.json) e é atendida
// pela API Express compilada em backend/dist (o build roda antes, no buildCommand).
export { default } from '../backend/dist/serverless.js';
