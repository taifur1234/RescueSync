import {Router} from 'express'
import {rateLimit} from 'express-rate-limit'
import User from '../models/user.model.js'
import Rescue from '../models/rescue.model.js'
import {Report} from '../controllers/family.controller.js'
import {Listing} from '../controllers/community.controller.js'
import {conditions} from '../controllers/conditions.controller.js'

const router=Router()
router.use(rateLimit({windowMs:60000,limit:90}))
router.get('/earthquakes',(req,res)=>conditions({params:{feed:'earthquakes'}},res))
router.get('/impact',async(req,res)=>{
  // Only publish totals. Do not send reports, locations or identities.
  const [resolved,volunteers,reunited,handoffs]=await Promise.all([
    Rescue.countDocuments({status:'resolved'}),
    User.countDocuments({role:'volunteer',suspended:{$ne:true},'application.status':'approved'}),
    Report.countDocuments({state:'reunited'}),
    Listing.countDocuments({state:'completed'})
  ])
  res.set('Cache-Control','public, max-age=60').json({resolved,volunteers,reunited,handoffs})
})
export default router
