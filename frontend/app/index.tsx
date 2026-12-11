import {Redirect} from 'expo-router';import {ActivityIndicator,View} from 'react-native';import {useAuth} from '@/context/AuthContext';
export default function Index(){const{token,ready}=useAuth();if(!ready)return <View style={{flex:1,justifyContent:'center'}}><ActivityIndicator/></View>;return <Redirect href={token?'/home':'/login'}/>}
