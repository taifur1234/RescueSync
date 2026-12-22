import mongoose from 'mongoose'

export const stages = ['submitted', 'accepted', 'enRoute', 'arrived', 'awaiting', 'resolved', 'cancelled']
const schema = new mongoose.Schema({
  _id: String,
  owner: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User' },
  kind: { type: String, required: true, enum: ['sos','flood','fire','earthquake','medical','other'] },
  image:{type:Buffer,select:false}, hasImage:Boolean,
  confirmedAt:Date,feedback:{rating:Number,comment:String,at:Date},
  priority: String,
  activeVolunteer: String,
  automatic:Boolean, autoRequested:Boolean, demoRun:Boolean, escalated:Boolean, offerUntil:Date,
  tried:{type:[String],default:undefined,select:false},
  completedBy: String,
  messages: { type:[{_id:false,key:String,sender:String,text:String,at:Date}],select:false },
  assignmentId: String,
  dispatchDecision: {type:mongoose.Schema.Types.Mixed,select:false},
  assignedAt: Date,
  dispatchEstimate: {type:new mongoose.Schema({
    mode:{type:String,enum:['road','straight']},metres:Number,seconds:Number,detour:Boolean
  },{_id:false})},
  responder: String,
  changes: [{ _id:false, actor:String, action:String, at:Date }],
  address: String,
  latitude: Number,
  longitude: Number,
  phone: String,
  people: Number,
  details: String,
  status: { type: String, enum: stages, default: 'submitted' },
  history: [{ _id: false, status: { type: String, enum: stages }, at: Date }],
}, { timestamps: true, collection: 'rescueRequests', bufferCommands: false })

export default mongoose.model('RescueRequest', schema)




