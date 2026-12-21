import mongoose from 'mongoose'
import { connectDB } from './config/db.js'
import User from './models/user.model.js'
import { createInterface } from 'node:readline/promises'

async function initialize() {
  const prompt = createInterface({input:process.stdin, output:process.stdout})
  try {
    const id = (await prompt.question('Atlas user document _id for your dedicated admin account: ')).trim()
    if (!/^[a-f0-9]{24}$/i.test(id)) return console.error('Invalid document ID')
    const email = (await prompt.question('Confirm the account email: ')).trim().toLowerCase()
    if (!email) return console.error('Email required')
    await connectDB()
    if (await User.exists({role:'admin'})) return console.error('An admin already exists')
    const filter = { _id:id, email, role:{$in:['citizen',null]}, suspended:{$ne:true}, application:null }
    if (!await User.exists(filter)) return console.error('Use a matching dedicated citizen account with no volunteer application')
    if (await prompt.question('Type ADMIN to grant access and end the current session: ') !== 'ADMIN') return
    const result = await User.updateOne(filter,{$set:{role:'admin'},$unset:{sessionHash:1,sessionExpiresAt:1}})
    if (!result.modifiedCount) return console.error('Account changed. No update made')
    console.log('Admin initialized. Sign in again.')
  } finally {
    prompt.close()
    await mongoose.disconnect()
  }
}
initialize().catch(()=>{
  console.error('Admin setup failed. Check database connectivity.')
  process.exitCode=1
})
