import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { clientOrigin } from './config/env.js'
import { notFound, errorHandler } from './middlewares/error.middleware.js'
import authRouter from './routes/auth.routes.js'
import healthRouter from './routes/health.routes.js'
import publicRouter from './routes/public.routes.js'

const app = express()
if(process.env.RENDER==='true')app.set('trust proxy',1)
app.use(helmet())
app.use(cors({ origin: clientOrigin, credentials: true }))
app.post(['/api/auth/apply/:account','/api/auth/requests/:account','/api/auth/avatar/:account','/api/auth/missing'], express.json({limit:'7mb'}))
app.use(express.json({ limit: '16kb' }))
app.use('/api/auth', authRouter)
app.use('/api/health', healthRouter)
app.use('/api/public',publicRouter)
app.use(notFound)
app.use(errorHandler)

export default app


