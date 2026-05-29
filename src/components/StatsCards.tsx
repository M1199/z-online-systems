import { ShoppingBag, Hourglass, Truck, CheckCircle2, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Order } from '../types';
import { translations } from '../translations';
import { motion } from 'framer-motion';

interface StatsCardsProps {
  language: 'ar' | 'en';
  orders: Order[];
}

export default function StatsCards({ language, orders }: StatsCardsProps) {
  const t = translations[language];
  const isRTL = language === 'ar';

  // Dynamic calculations from real-time core state!
  const totalCount = orders.length;
  const pendingCount = orders.filter(o => o.status === 'new' || o.status === 'confirmed').length;
  const shippedCount = orders.filter(o => o.status === 'shipped').length;
  const completedCount = orders.filter(o => o.status === 'delivered').length;

  // Let's create beautiful configurations representing our 4 indicators with brand-new capsule gradient design
  const statsConfig = [
    {
      id: 'total',
      title: t.statTotalOrders,
      value: totalCount,
      change: "+12.4%",
      trend: 'up' as const,
      icon: ShoppingBag,
      gradient: "from-cyan-400 via-[#3da0e7] to-blue-600",
      shadow: "shadow-blue-500/20"
    },
    {
      id: 'pending',
      title: t.statPendingOrders,
      value: pendingCount,
      change: "-4.1%",
      trend: 'down' as const,
      icon: Hourglass,
      gradient: "from-rose-500 via-pink-500 to-red-600",
      shadow: "shadow-red-500/20"
    },
    {
      id: 'shipped',
      title: t.statShippedOrders,
      value: shippedCount,
      change: "+8.2%",
      trend: 'up' as const,
      icon: Truck,
      gradient: "from-indigo-400 via-purple-500 to-violet-700",
      shadow: "shadow-purple-500/20"
    },
    {
      id: 'completed',
      title: t.statCompletedOrders,
      value: completedCount,
      change: "+24.5%",
      trend: 'up' as const,
      icon: CheckCircle2,
      gradient: "from-emerald-400 via-teal-500 to-emerald-600",
      shadow: "shadow-emerald-500/20"
    }
  ];

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {statsConfig.map((stat) => {
        const Icon = stat.icon;
        return (
          <motion.div
            key={stat.id}
            layout
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 100, damping: 15 }}
            className={`relative overflow-hidden rounded-full p-6 text-white bg-gradient-to-r ${stat.gradient} hover:scale-[1.02] duration-300 shadow-xl ${stat.shadow}`}
          >
            {/* Ambient Background Glow Accent */}
            <div className={`absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10 blur-xl`} />

            {/* Layout structured exactly like the horizontal capsules in the mockup */}
            <div className={`flex items-center gap-4 ${isRTL ? 'flex-row-reverse text-right' : 'flex-row text-left'}`}>
              
              {/* Clean White double-ring Glass Circle Icon Box */}
              <div className="h-14 w-14 shrink-0 rounded-full border border-white/30 bg-white/10 flex items-center justify-center shadow-inner">
                <Icon className="h-6 w-6 text-white animate-pulse" />
              </div>

              {/* Labels and Values */}
              <div className="flex-1 min-w-0">
                <span className="block text-xs md:text-sm font-extrabold text-white/95 uppercase tracking-wider truncate">
                  {stat.title}
                </span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="font-sans text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight">
                    {stat.value}
                  </span>
                  
                  {/* Miniature trend bubble inside the capsule */}
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-extrabold">
                    {stat.change}
                  </span>
                </div>
              </div>

            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
