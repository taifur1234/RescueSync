import Rescue from '../models/rescue.model.js'
import mongoose from 'mongoose'
import './env.js'
import User from '../models/user.model.js'

let indexReady = false

export function databaseReady() {
  return indexReady && mongoose.connection.readyState === 1
}

export async function connectDB() {
  indexReady = false
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is missing')
  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: 'rescuesync',
    serverSelectionTimeoutMS: 10000,
    autoIndex: false,
    autoCreate: false,
  })
  await User.collection.createIndex({ email: 1 }, { unique: true })
  await Rescue.collection.createIndex({ activeVolunteer:1 }, { unique:true, sparse:true })
  await Rescue.collection.createIndexes([
    {key:{owner:1,createdAt:-1},name:'owner_history'},
    {key:{automatic:1,status:1,createdAt:1},name:'dispatch_queue'},
    {key:{offerUntil:1},sparse:true,name:'dispatch_deadline'},
    {key:{completedBy:1,updatedAt:-1},name:'volunteer_history',sparse:true},
    {key:{createdAt:-1},name:'queue_by_date'},
  ])
  indexReady = true
}

