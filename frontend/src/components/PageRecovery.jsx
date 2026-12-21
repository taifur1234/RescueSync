import {Component} from 'react'

// A failed lazy import should leave a usable route out, even after a deployment.
export default class PageRecovery extends Component {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  componentDidUpdate(previous){
    if(this.state.failed&&previous.path!==this.props.path)this.setState({failed:false})
  }
  render(){
    if(!this.state.failed)return this.props.children
    const {t,path}=this.props
    return <section role="alert" className="wrap grid min-h-[70vh] place-content-center gap-4 pt-28">
      <h1 className="ui-page-title">{t('This page couldn’t load','पेज लोड नहीं हुआ')}</h1>
      <p className="max-w-lg text-slate-600">{t('Check your connection and reload. If you just sent an SOS, check My requests before sending another.','कनेक्शन जाँचकर पेज फिर खोलें। अगर अभी SOS भेजा है, तो दोबारा भेजने से पहले मेरे अनुरोध देखें।')}</p>
      <div className="flex flex-wrap gap-3">
        <button className="ui-button ui-primary" onClick={()=>window.location.reload()}>{t('Reload page','फिर लोड करें')}</button>
        <a className="ui-button ui-outline" href={path==='/guides'?'/':'/guides'}>{path==='/guides'?t('Home','होम'):t('Safety guides','सुरक्षा गाइड')}</a>
      </div>
    </section>
  }
}
