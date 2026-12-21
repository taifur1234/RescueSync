import mongoose from 'mongoose'

export const roles = ['citizen', 'volunteer', 'admin']

const userSchema = new mongoose.Schema({
  role: { type: String, enum: roles, default: 'citizen', required: true },
  phone: { type: String, maxlength: 24 },
  city: { type: String, maxlength: 80 },
  contactName: { type: String, maxlength: 100 },
  contactPhone: { type: String, maxlength: 24 },
  fullName: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  photo:{type:Buffer,select:false},
  proof:{type:Buffer,select:false},
  suspended: Boolean,
  available: Boolean,
  demoPoint: { type: new mongoose.Schema({latitude:Number, longitude:Number, area:String}, {_id:false}), select:false },
  application: {
    _id:false, type: new mongoose.Schema({
      hasProof:Boolean, id:String, status:String, skills:String, availability:String, phone:String, city:String,
      submittedAt:Date, reviewedAt:Date, note:String,
    }, {_id:false, id:false}),
  },
  events: [{ _id:false, actor:String, action:String, at:Date, note:String }],
  notices: { type:[{kind:String,caseId:String,at:Date,read:Boolean}],select:false },
  lastLoginAt: Date,
  sessionHash: { type: String, select: false },
  sessionExpiresAt: Date,
}, { timestamps: true, collection: 'users', bufferCommands: false })

export default mongoose.model('User', userSchema)




