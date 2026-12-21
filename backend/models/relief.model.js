import mongoose from 'mongoose'

const options={timestamps:true,optimisticConcurrency:true,bufferCommands:false}
export const Alert=mongoose.model('Alert',new mongoose.Schema({
  title:String,city:String,level:String,body:String,source:String,expiresAt:Date,
  publisher:String,withdrawnAt:Date,withdrawnBy:String,
},{...options,collection:'disasterAlerts'}))

export const Shelter=mongoose.model('Shelter',new mongoose.Schema({
  name:String,city:String,address:String,phone:String,latitude:Number,longitude:Number,
  capacity:Number,occupied:Number,open:Boolean,editor:String,demo:Boolean,
  stock:[{name:String,unit:String,quantity:Number,threshold:Number}],
  movements:[{_id:false,name:String,unit:String,delta:Number,balance:Number,actor:String,at:Date}],
},{...options,collection:'shelters'}))
