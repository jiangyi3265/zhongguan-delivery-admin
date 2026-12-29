<template>
  <div class="qicai-page" v-loading="loading">
    <header class="page-head">
      <div>
        <p class="eyebrow">QICAI OPERATIONS</p>
        <h1>{{ sectionTitle }}</h1>
        <p>{{ sectionCopy }}</p>
      </div>
      <div class="live-state">
        <small :class="{ delayed: refreshFailed }">{{ refreshFailed ? '更新中断，正在重试' : '每 15 秒更新' }}</small>
        <el-button @click="refreshPageData">刷新数据</el-button>
      </div>
    </header>

    <StockReceipts v-if="section === 'dashboard' || (section === 'orders' && orderAudience === 'consumer')"
      ref="stockPanel" :fetch-rows="stockList" @changed="refreshLive" />
    <section v-if="section === 'dashboard' || section === 'products'" class="surface" style="margin-bottom:20px;display:flex;flex-wrap:wrap;gap:12px">
      <el-button @click="warehouseDrawer = true">前置仓管理</el-button>
      <el-button @click="groupBuyDrawer = true">前置仓拼团</el-button>
      <el-button v-if="section === 'dashboard'" type="primary" @click="$router.push('/qicai/products')">按大类查看商品</el-button>
      <el-button @click="$router.push('/qicai/commissions')">分成统计</el-button>
      <el-button @click="$router.push('/qicai/commissions?tab=partners')">合作方账号</el-button>
    </section>
    <ArrivalNoticeSettings v-if="section === 'dashboard'" />
    <StoreSettings v-if="section === 'dashboard'" />
    <template v-if="section === 'dashboard'">
      <section class="surface revenue" aria-label="营业额统计">
        <div class="revenue-heading">
          <h2>营业额</h2>
          <strong aria-live="polite">{{ dashboard.revenue == null ? '—' : '¥' + money(dashboard.revenue) }}</strong>
        </div>
        <div class="revenue-filters">
          <el-radio-group :model-value="revenuePeriod" aria-label="营业额统计周期" @change="changeRevenue">
            <el-radio-button value="all">累计</el-radio-button>
            <el-radio-button value="today">今日</el-radio-button>
            <el-radio-button value="month">本月</el-radio-button>
          </el-radio-group>
          <el-date-picker :model-value="revenueRange" type="daterange" value-format="YYYY-MM-DD"
            range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期"
            :editable="false" unlink-panels @update:model-value="selectRevenueRange" />
        </div>
        <small>仅统计已完成订单，含起止当天（北京时间）。现场提货按付款完成时间，订送按送达时间。取消和退款不计入。</small>
      </section>
      <section class="surface" style="margin-bottom:20px"><div class="surface-title"><h2>C端销售 · 按前置仓</h2><span class="muted">销售金额只计已完成订单，按仓累计</span></div><WarehouseGroups :rows="dashboard.consumerWarehouses || []" mode="sales" v-slot="{ rows: warehouses }"><el-table :data="warehouses" empty-text="暂无前置仓销售"><el-table-column prop="name" label="前置仓" min-width="180" /><el-table-column prop="total" label="订单数" width="110" /><el-table-column prop="completed" label="已完成" width="110" /><el-table-column label="销售金额" width="160" align="right"><template #default="{ row }">¥{{ money(row.salesAmount) }}</template></el-table-column></el-table></WarehouseGroups></section>
      <div class="metrics-grid">
        <article v-for="item in metrics" :key="item.label" class="metric-card">
          <span>{{ item.label }}</span><strong>{{ item.value }}</strong><small>{{ item.note }}</small>
        </article>
      </div>
      <section class="surface">
        <div class="surface-title"><h2>最近订单</h2><el-button text @click="$router.push('/qicai/orders')">查看全部</el-button></div>
        <el-table :data="dashboard.recentOrders || []" empty-text="暂无订单">
          <el-table-column prop="orderNo" label="订单编号" min-width="200" />
          <el-table-column label="客户" min-width="175">
            <template #default="{ row }">{{ row.customerName }}<PurchaseBadge :returning="row.returningCustomer" /></template>
          </el-table-column>
          <el-table-column label="类型" width="90"><template #default="{ row }">{{ audienceLabel(row.audience) }}</template></el-table-column>
          <el-table-column label="状态" width="110"><template #default="{ row }"><el-tag :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="金额" width="130" align="right"><template #default="{ row }">¥{{ money(row.payableAmount) }}</template></el-table-column>
          <el-table-column label="创建时间" min-width="170"><template #default="{ row }">{{ dateTime(row.createdAt) }}</template></el-table-column>
        </el-table>
      </section>
    </template>

    <template v-else-if="section === 'customers'">
      <section class="surface">
        <div class="toolbar">
          <el-input v-model="filters.keyword" clearable placeholder="手机号、联系人、企业名称或税号" @keyup.enter="search" />
          <el-select v-model="filters.audience" clearable placeholder="账号类型"><el-option label="企业客户" value="business" /><el-option label="个人客户" value="consumer" /></el-select>
          <el-button @click="salesDrawer = true">销售员管理</el-button>
          <el-select v-model="filters.status" clearable placeholder="账号状态"><el-option v-for="item in customerStatuses" :key="item.value" :label="item.label" :value="item.value" /></el-select>
          <el-button type="primary" @click="search">查询</el-button>
          <el-button @click="resetFilters">重置</el-button>
        </div>
        <el-table :data="rows" empty-text="暂无客户">
          <el-table-column prop="id" label="ID" width="70" />
          <el-table-column label="客户" min-width="190"><template #default="{ row }"><strong>{{ row.companyName || row.contactName }}</strong><PurchaseBadge :returning="row.returningCustomer" /><div class="muted">{{ row.phone }}</div></template></el-table-column>
          <el-table-column label="类型" width="100"><template #default="{ row }">{{ audienceLabel(row.audience) }}</template></el-table-column>
          <el-table-column prop="contactName" label="联系人" min-width="110" />
          <el-table-column label="所属销售员" min-width="145"><template #default="{ row }"><template v-if="row.audience === 'business'">{{ row.salesName || '未分配' }} <el-button link type="primary" @click="assignSales(row)">分配</el-button></template><span v-else>—</span></template></el-table-column>
          <el-table-column label="下单前置仓" min-width="180"><template #default="{ row }">{{ row.audience === 'consumer' ? (row.warehouseNames || '暂无有效订单') : '—' }}</template></el-table-column>
          <el-table-column prop="taxId" label="纳税识别码" min-width="180" show-overflow-tooltip />
          <el-table-column prop="address" label="住址" min-width="180" show-overflow-tooltip />
          <el-table-column label="状态" width="110"><template #default="{ row }"><el-tag :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="操作" width="230" fixed="right"><template #default="{ row }">
            <el-button v-if="row.status !== 'ACTIVE'" link type="success" @click="changeCustomer(row, 'ACTIVE')">通过/启用</el-button>
            <el-button v-if="row.status === 'PENDING'" link type="danger" @click="changeCustomer(row, 'REJECTED')">驳回</el-button>
            <el-button v-if="row.status === 'ACTIVE'" link type="warning" @click="changeCustomer(row, 'DISABLED')">停用</el-button>
          </template></el-table-column>
        </el-table>
        <pagination v-show="total > 0" :total="total" v-model:page="filters.pageNum" v-model:limit="filters.pageSize" @pagination="load" />
      </section>
    </template>

    <template v-else-if="section === 'products'">
      <section class="surface">
        <div v-if="productGroup" class="group-return">
          <el-button link type="primary" @click="backToCategories">← 返回食品大类</el-button>
          <strong>{{ foodCategories.find(item => item.id === productGroup.id)?.name || productGroup.name }}</strong>
          <span class="muted">{{ total }} 款商品</span>
        </div>
        <div class="toolbar product-toolbar">
          <el-input v-model="filters.keyword" clearable placeholder="商品名称或 SKU" @keyup.enter="search" />
          <el-select v-model="filters.status" clearable placeholder="状态"><el-option label="上架" value="ACTIVE" /><el-option label="下架" value="INACTIVE" /></el-select>
          <el-button type="primary" @click="search">查询</el-button><el-button @click="resetFilters">重置</el-button>
          <el-button class="push-right" @click="foodDrawer = true">食品大类管理</el-button><el-button @click="brandDrawer = true">品牌管理</el-button><el-button type="primary" @click="openProduct()">新增商品</el-button>
        </div>
        <el-alert v-if="productLoadFailed" type="error" title="商品数据加载失败，请刷新重试" :closable="false" />
        <GroupDirectory v-else-if="!productGroup" title="食品大类" unit="款" :groups="categoryFolders"
          :empty="loading ? '正在加载食品大类' : '没有匹配的食品大类或商品'" @open="openCategory">
          <el-input v-model="categoryQuery" class="category-query" clearable placeholder="搜索大类名称" />
        </GroupDirectory>
        <el-table v-else :data="rows" empty-text="该大类下暂无匹配商品">
          <el-table-column prop="sku" label="SKU" min-width="140" />
          <el-table-column prop="businessName" label="B端商品名称" min-width="220" show-overflow-tooltip /><el-table-column prop="consumerName" label="C端商品名称" min-width="220" show-overflow-tooltip />
          <el-table-column prop="foodCategoryName" label="食品大类" width="130" /><el-table-column prop="category" label="规格分类" width="110" />
          <el-table-column prop="brandName" label="所属品牌" min-width="130" />
          <el-table-column label="B端价" width="120" align="right"><template #default="{ row }">¥{{ money(row.businessPrice) }}</template></el-table-column>
          <el-table-column label="C端零售价" width="120" align="right"><template #default="{ row }">¥{{ money(row.consumerPrice) }}</template></el-table-column>
          <el-table-column label="C端会员价" width="120" align="right"><template #default="{ row }">¥{{ money(row.memberPrice ?? row.consumerPrice) }}</template></el-table-column>
          <el-table-column label="前置仓 / 配送员分成" width="185" align="right">
            <template #default="{ row }">{{ row.warehouseRate == null ? '未设置' : '¥' + money(row.warehouseRate) + ' / ¥' + money(row.courierRate) + '（每' + row.consumerUnit + '）' }}</template>
          </el-table-column>
          <el-table-column prop="stock" label="库存" width="90" align="right" />
          <el-table-column label="展示排序" width="100" align="right"><template #default="{ row }">{{ row.sortOrder ?? 9999 }}</template></el-table-column>
          <el-table-column label="状态" width="90"><template #default="{ row }"><el-tag :type="row.status === 'ACTIVE' ? 'success' : 'info'">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="操作" width="130" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="openProduct(row)">编辑</el-button><el-button link type="danger" @click="removeProduct(row)">删除</el-button></template></el-table-column>
        </el-table>
        <pagination v-if="productGroup && total > 0" :total="total" v-model:page="filters.pageNum" v-model:limit="filters.pageSize" @pagination="load" />
      </section>
      <div style="margin-top:20px"><StoreSettings /></div>
    </template>

    <template v-else-if="section === 'couriers'">
      <section class="surface">
        <div class="toolbar"><el-button class="push-right" type="primary" @click="openCourier()">新增配送员</el-button></div>
        <el-table :data="rows" empty-text="暂无配送员，请先创建账号">
          <el-table-column prop="id" label="ID" width="70" />
          <el-table-column prop="name" label="姓名" min-width="130" />
          <el-table-column prop="phone" label="手机号" min-width="145" />
          <el-table-column prop="vehicleNo" label="车牌号" min-width="130" />
          <el-table-column label="接单状态" width="110"><template #default="{ row }"><el-tag :type="row.available ? 'success' : 'info'">{{ row.available ? '可接单' : '暂停接单' }}</el-tag></template></el-table-column>
          <el-table-column label="账号状态" width="100"><template #default="{ row }"><el-tag :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="操作" width="130" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="openCourier(row)">编辑</el-button><el-button link type="danger" @click="removeCourier(row)">删除</el-button></template></el-table-column>
        </el-table>
      </section>
    </template>

    <template v-else-if="section === 'orders'">
      <section class="surface">
        <el-tabs :model-value="orderAudience" @update:model-value="selectOrderAudience"><el-tab-pane label="C端订单 · 按前置仓" name="consumer" /><el-tab-pane label="B端订单" name="business" /></el-tabs>
        <WarehouseGroups v-if="orderAudience === 'consumer' && orderWarehouse === null"
          v-model="orderDistrict" v-model:query="orderDistrictQuery" :rows="orderFolders" mode="orders" v-slot="{ rows: warehouses }">
          <el-table :data="warehouses" empty-text="暂无前置仓" class="warehouse-folders" @row-click="openOrderWarehouse">
            <el-table-column label="前置仓" min-width="230"><template #default="{ row }"><strong>{{ row.name }}</strong><div class="muted">{{ row.address }}</div><small v-if="row.status === 'INACTIVE'" class="muted">已停用，历史订单保留</small></template></el-table-column>
            <el-table-column prop="total" label="全部订单" width="100" /><el-table-column label="待支付" width="100"><template #default="{ row }">{{ row.pendingPayment || 0 }}</template></el-table-column><el-table-column label="待成团" width="90" prop="pendingGroup" /><el-table-column label="待发货" width="100"><template #default="{ row }">{{ row.pendingShipment || 0 }}</template></el-table-column><el-table-column label="配送中" width="100"><template #default="{ row }">{{ row.delivering || 0 }}</template></el-table-column><el-table-column label="已完成" width="100"><template #default="{ row }">{{ row.completed || 0 }}</template></el-table-column>
            <el-table-column label="销售金额" width="140" align="right"><template #default="{ row }">¥{{ money(row.salesAmount) }}</template></el-table-column>
            <el-table-column label="操作" width="125"><template #default="{ row }"><el-button link type="primary" @click.stop="openOrderWarehouse(row)">查看仓内订单</el-button></template></el-table-column>
          </el-table>
        </WarehouseGroups>
        <template v-else>
        <div v-if="orderAudience === 'consumer'" class="surface-title"><el-button @click="backToWarehouses">返回前置仓</el-button><h2>{{ warehouseName }}</h2><span class="muted">{{ total }} 笔订单</span></div>
        <div class="toolbar">
          <el-input v-model="filters.keyword" clearable :placeholder="orderAudience === 'consumer' ? '提货码、订单号、联系人或电话' : '订单号、联系人或电话'" @keyup.enter="search" />
          <el-select v-model="filters.status" clearable placeholder="订单状态"><el-option v-for="item in orderStatuses" :key="item.value" :label="item.label" :value="item.value" /></el-select>
          <el-button type="primary" @click="search">查询</el-button><el-button @click="resetFilters">重置</el-button><el-button v-if="orderAudience === 'consumer'" class="push-right" :loading="exporting" @click="exportOrders">导出 Excel</el-button>
        </div>
        <el-table :data="rows" empty-text="暂无订单">
          <el-table-column label="订单编号" min-width="205"><template #default="{row}">{{ row.orderNo }}<div v-if="row.fulfillmentMode === 'IN_STOCK'">{{ onsiteStatus(row) }}</div><div v-if="row.groupBuy" class="muted">拼团 #{{ row.groupBuy.campaignId }} · {{ row.groupBuy.paidQty }}/{{ row.groupBuy.targetQty }} {{ row.groupBuy.unit }}</div></template></el-table-column>
          <el-table-column v-if="orderAudience === 'consumer'" label="提货码" min-width="113"><template #default="{ row }"><span v-if="row.fulfillmentMode === 'IN_STOCK'">—</span><strong v-else-if="row.pickupCode" class="pickup-number" :class="{ muted: !row.pickupCodeValid }">{{ row.pickupCode }}</strong><span v-else class="muted">{{ row.groupBuy && ['PENDING_GROUP','PENDING_PAYMENT'].includes(row.status) ? '成团后生成' : row.paymentStatus === 'UNPAID' ? '付款后生成' : '暂无' }}</span><div v-if="row.pickupCode && !row.pickupCodeValid" class="muted">已失效</div></template></el-table-column>
          <el-table-column label="客户" min-width="150"><template #default="{ row }">{{ row.companyName || row.contactName }}<PurchaseBadge :returning="row.returningCustomer" /><div class="muted">{{ audienceLabel(row.audience) }}</div></template></el-table-column>
          <el-table-column label="支付" width="93"><template #default="{ row }">{{ paymentLabel(row.paymentStatus) }}</template></el-table-column><el-table-column label="金额" width="105" align="right"><template #default="{ row }">¥{{ money(row.payableAmount) }}</template></el-table-column>
          <el-table-column label="状态" width="96"><template #default="{ row }"><el-tag :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="创建时间" min-width="170"><template #default="{ row }">{{ dateTime(row.createdAt) }}</template></el-table-column>
          <el-table-column label="操作" width="155" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="showOrder(row)">详情</el-button>
              <el-button v-if="row.status === 'PENDING_SHIPMENT' && row.fulfillmentMode !== 'IN_STOCK' && ['PAID', 'NOT_REQUIRED', 'NO_PAYMENT_REQUIRED'].includes(row.paymentStatus)"
                link type="primary" @click="openAssign(row)">{{ row.paymentStatus === 'PAID' ? '选择配送员' : '指派配送' }}</el-button>
              <el-button v-if="['PENDING_PAYMENT', 'PENDING_SHIPMENT', 'PENDING_PICKUP'].includes(row.status) && ['UNPAID', 'NOT_REQUIRED', 'NO_PAYMENT_REQUIRED'].includes(row.paymentStatus)"
                link type="danger" @click="cancel(row)">取消</el-button>
              <el-button v-if="row.status === 'CANCELLED'" link type="danger" @click="removeOrder(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <pagination v-show="total > 0" :total="total" v-model:page="filters.pageNum" v-model:limit="filters.pageSize" @pagination="load" />
        </template>
      </section>
    </template>

    <template v-else-if="section === 'deliveries'">
      <section class="surface">
        <div class="toolbar"><el-select v-model="filters.status" clearable placeholder="配送状态"><el-option v-for="item in deliveryStatuses" :key="item.value" :label="item.label" :value="item.value" /></el-select><el-button type="primary" @click="search">查询</el-button><el-button @click="resetFilters">重置</el-button></div>
        <el-table :data="rows" empty-text="暂无配送任务">
          <el-table-column prop="taskNo" label="任务编号" min-width="205" />
          <el-table-column label="订单编号" min-width="205"><template #default="{row}">{{ row.orderNo }}<div v-if="row.groupBuy" class="muted">拼团 #{{ row.groupBuy.campaignId }} · {{ row.groupBuy.paidQty }}/{{ row.groupBuy.targetQty }} {{ row.groupBuy.unit }}</div></template></el-table-column>
          <el-table-column label="配送员" min-width="130"><template #default="{ row }">{{ row.courierName || '待分配' }}<div class="muted">{{ row.vehicleNo || '-' }}</div></template></el-table-column>
          <el-table-column prop="deliveryAddress" label="收货地址" min-width="230" show-overflow-tooltip />
          <el-table-column label="里程" width="90"><template #default="{ row }">{{ row.distanceKm || 0 }} km</template></el-table-column>
          <el-table-column label="状态" width="110"><template #default="{ row }"><el-tag :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="送达照片" min-width="175"><template #default="{ row }">
            <el-button v-if="row.deliveryProofUrls?.length" link type="primary" @click="openProofs(row)">查看送达照片（{{ row.deliveryProofUrls.length }}）</el-button>
            <el-button v-else-if="row.pickupProofUrls?.length" link type="primary" @click="openProofs(row)">查看取货照片</el-button>
            <span v-else class="muted">{{ row.proofsPurgedAt ? '送达已满30天，照片已清理' : '暂无照片' }}</span>
            <div v-if="row.signedName" class="muted">签收：{{ row.signedName }}</div>
          </template></el-table-column>
          <el-table-column label="操作" width="110" fixed="right"><template #default="{ row }"><el-tooltip :disabled="canDeleteDelivery(row)" content="已取货或配送中的任务不能删除"><span><el-button link type="danger" :disabled="!canDeleteDelivery(row) || deletingDelivery" @click="removeDelivery(row)">删除</el-button></span></el-tooltip></template></el-table-column>
        </el-table>
        <pagination v-show="total > 0" :total="total" v-model:page="filters.pageNum" v-model:limit="filters.pageSize" @pagination="load" />
      </section>
    </template>

    <template v-else-if="section === 'coupons'">
      <section class="surface">
        <div class="toolbar"><el-select v-model="filters.status" clearable placeholder="状态"><el-option label="启用" value="ACTIVE" /><el-option label="停用" value="INACTIVE" /></el-select><el-button type="primary" @click="search">查询</el-button><el-button @click="resetFilters">重置</el-button><el-button class="push-right" type="primary" @click="openCoupon()">新增优惠券</el-button></div>
        <el-table :data="rows" empty-text="暂无优惠券">
          <el-table-column prop="name" label="名称" min-width="190" />
          <el-table-column label="适用账号" width="110"><template #default="{ row }">{{ row.audience === 'all' ? '全部' : audienceLabel(row.audience) }}</template></el-table-column>
          <el-table-column label="门槛/优惠" min-width="150"><template #default="{ row }">满 ¥{{ money(row.thresholdAmount) }} 减 ¥{{ money(row.discountAmount) }}</template></el-table-column>
          <el-table-column label="有效期" min-width="270"><template #default="{ row }">{{ dateTime(row.validFrom) }} 至 {{ dateTime(row.validTo) }}</template></el-table-column>
          <el-table-column label="状态" width="90"><template #default="{ row }"><el-tag :type="row.status === 'ACTIVE' ? 'success' : 'info'">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
          <el-table-column label="操作" width="190" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="openCoupon(row)">编辑</el-button><el-button link type="success" @click="openGrant(row)">发券</el-button><el-button link type="danger" @click="removeCoupon(row)">删除</el-button></template></el-table-column>
        </el-table>
        <pagination v-show="total > 0" :total="total" v-model:page="filters.pageNum" v-model:limit="filters.pageSize" @pagination="load" />
      </section>
    </template>

    <el-drawer v-if="salesDrawer" v-model="salesDrawer" title="销售员管理" size="min(1100px, 100%)" destroy-on-close><SalesManager @changed="load" /></el-drawer>
    <el-dialog v-model="salesDialog" title="分配客户销售员" width="min(480px, 95%)">
      <p>{{ salesCustomer?.companyName }}</p><el-select v-model="salesOwner" clearable placeholder="未分配，由管理员审核"><el-option v-for="user in salesAccounts" :key="user.id" :label="user.name + '（' + user.username + '）'" :value="user.id" /></el-select>
      <template #footer><el-button :disabled="saving" @click="salesDialog = false">取消</el-button><el-button type="primary" :loading="saving" @click="saveSalesOwner">保存归属</el-button></template>
    </el-dialog>
    <el-drawer v-if="brandDrawer" v-model="brandDrawer" title="品牌与介绍图片" size="min(960px, 100%)" destroy-on-close><BrandManager @changed="loadBrands" /></el-drawer>
    <el-drawer v-if="groupBuyDrawer" v-model="groupBuyDrawer" title="前置仓拼团" size="min(1160px, 100%)" destroy-on-close><GroupBuyManager /></el-drawer>
    <el-drawer v-if="warehouseDrawer" v-model="warehouseDrawer" title="前置仓管理" size="min(1100px, 100%)" destroy-on-close><WarehouseManager @changed="load" /></el-drawer>
    <el-drawer v-if="foodDrawer" v-model="foodDrawer" title="食品大类管理" size="min(800px, 100%)" destroy-on-close><FoodCategoryManager @changed="loadFoods(); load()" /></el-drawer>
    <el-dialog v-model="productDialog" :title="productForm.id ? '编辑商品' : '新增商品'" width="640px" destroy-on-close>
      <el-form label-width="92px"><el-form-item label="食品大类" required><el-select v-model="productForm.foodCategoryId"><el-option v-for="item in foodCategories" :key="item.id" :value="item.id" :label="item.name + (item.visible ? '' : '（已隐藏）')" /></el-select></el-form-item><el-form-item label="所属品牌"><el-select v-model="productForm.brandId" clearable placeholder="请选择品牌（可留空）"><el-option v-for="brand in brands" :key="brand.id" :label="brand.name + (brand.status === 'ACTIVE' ? '' : '（已停用）')" :value="brand.id" /></el-select></el-form-item></el-form>
      <el-form label-width="92px"><el-form-item label="商品主图"><div><img v-if="productForm.imageUrl" :src="imageSource(productForm.imageUrl)" alt="商品主图预览" style="width:128px;height:128px;object-fit:contain;display:block;border:1px solid #ddd;margin-bottom:12px" /><el-upload accept="image/jpeg,image/png" :show-file-list="false" :auto-upload="false" :on-change="chooseProductImage" :disabled="imageUploading"><el-button :loading="imageUploading">{{ productForm.imageUrl ? '替换图片' : '上传图片' }}</el-button></el-upload><el-button v-if="productForm.imageUrl" link type="danger" :disabled="imageUploading" @click="productForm.imageUrl = ''">移除图片</el-button><p style="color:#777;font-size:12px;margin:8px 0 0">静态 JPEG 或 PNG，最大20MB，上传时自动缩放压缩。图片保存商品后生效。</p></div></el-form-item><el-row :gutter="16"><el-col :span="12"><el-form-item label="SKU" required><el-input v-model="productForm.sku" maxlength="64" /></el-form-item></el-col><el-col :span="12"><el-form-item label="分类" required><el-input v-model="productForm.category" maxlength="60" /></el-form-item></el-col></el-row><el-form-item label="B端商品名称" required><el-input v-model="productForm.businessName" maxlength="160" placeholder="企业客户看到的商品名称" /></el-form-item><el-form-item label="C端商品名称" required><el-input v-model="productForm.consumerName" maxlength="160" placeholder="个人客户看到的商品名称" /></el-form-item><el-form-item label="副标题"><el-input v-model="productForm.subtitle" maxlength="255" /></el-form-item><el-row :gutter="16"><el-col :span="8"><el-form-item label="库存" required><el-input-number v-model="productForm.stock" :min="0" :max="9007199254740991" :precision="0" /></el-form-item></el-col><el-col :span="8"><el-form-item label="状态"><el-select v-model="productForm.status"><el-option label="上架" value="ACTIVE" /><el-option label="下架" value="INACTIVE" /></el-select></el-form-item></el-col></el-row><el-row :gutter="16"><el-col :span="12"><el-form-item label="B端采购单位" required><el-input v-model="productForm.businessUnit" maxlength="20" placeholder="如：箱" /></el-form-item><el-form-item label="B端价" required><el-input-number v-model="productForm.businessPrice" :min="0.01" :precision="2" /></el-form-item></el-col><el-col :span="12"><el-form-item label="C端采购单位" required><el-input v-model="productForm.consumerUnit" @change="resetRatesForUnit" maxlength="20" placeholder="如：袋" /></el-form-item><el-form-item label="C端零售价" required><el-input-number v-model="productForm.consumerPrice" :min="0.01" :precision="2" /></el-form-item><el-form-item label="C端会员价"><el-input-number v-model="productForm.memberPrice" placeholder="同零售价" :min="0.01" :precision="2" /></el-form-item></el-col></el-row><p style="color:#777;font-size:12px">C端展示零售价和会员价，个人客户注册后按会员价结算。留空的会员价按本次零售价保存。B/C端价格分别按对应采购单位计价。共用库存按购买数量扣减，不自动进行箱、袋换算。</p></el-form>
      <el-form label-width="92px">
        <div class="product-rates">
          <strong>C 端分成（元 / {{ productForm.consumerUnit || '件' }}）</strong>
          <el-row :gutter="12">
            <el-col :xs="24" :sm="12" v-for="field in commissionFields" :key="field.key">
              <el-form-item :label="field.label">
                <el-input v-model.trim="productForm[field.key]" :aria-label="field.label" placeholder="未设置"
                  inputmode="decimal" />
              </el-form-item>
            </el-col>
          </el-row>
          <div class="muted">首次设置会补算这个商品同单位的历史已送达订单。之后调整只影响新送达的订单。不分成的一方请填 0。</div>
        </div>
        <el-form-item label="展示排序">
          <el-input-number v-model="productForm.sortOrder" :min="0" :max="9999" :precision="0" :value-on-clear="9999" aria-label="商品展示排序" />
          <span class="muted" style="margin-left:12px">适用于 B/C 端商品列表，数字越小越靠前。</span>
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="productDialog = false">取消</el-button><el-button type="primary" :loading="saving" :disabled="imageUploading" @click="saveProduct">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="courierDialog" :title="courierForm.id ? '编辑配送员' : '新增配送员'" width="560px" destroy-on-close>
      <p>配送员使用手机号和密码登录配送工作台，仅查看本人任务。<router-link target="_blank" to="/courier-workbench">打开配送员登录入口</router-link></p><el-form label-width="92px"><el-row :gutter="16"><el-col :span="12"><el-form-item label="姓名" required><el-input v-model="courierForm.name" maxlength="60" /></el-form-item></el-col><el-col :span="12"><el-form-item label="手机号" required><el-input v-model="courierForm.phone" maxlength="11" /></el-form-item></el-col></el-row><el-form-item :label="courierForm.id ? '重置密码' : '登录密码'" :required="!courierForm.id"><el-input v-model="courierForm.password" type="password" show-password maxlength="64" :placeholder="courierForm.id ? '不修改请留空' : '至少 8 位'" /></el-form-item><el-form-item label="车牌号"><el-input v-model="courierForm.vehicleNo" maxlength="32" /></el-form-item><el-row :gutter="16"><el-col :span="12"><el-form-item label="账号状态"><el-select v-model="courierForm.status"><el-option label="启用" value="ACTIVE" /><el-option label="停用" value="DISABLED" /></el-select></el-form-item></el-col><el-col :span="12"><el-form-item label="允许接单"><el-switch v-model="courierForm.available" :disabled="courierForm.status !== 'ACTIVE'" /></el-form-item></el-col></el-row></el-form>
      <template #footer><el-button @click="courierDialog=false">取消</el-button><el-button type="primary" :loading="saving" @click="saveCourier">保存</el-button></template>
    </el-dialog>

    <el-drawer v-model="orderDrawer" title="订单详情" size="560px"><template v-if="orderDetail.id"><el-descriptions :column="1" border><el-descriptions-item label="订单编号">{{ orderDetail.orderNo }}</el-descriptions-item><el-descriptions-item v-if="orderDetail.fulfillmentMode === 'IN_STOCK'" label="提货方式">{{ onsiteStatus(orderDetail) }}</el-descriptions-item><el-descriptions-item v-if="orderDetail.groupBuy" label="前置仓拼团">活动 #{{ orderDetail.groupBuy.campaignId }} · 已拼 {{ orderDetail.groupBuy.paidQty }}/{{ orderDetail.groupBuy.targetQty }} {{ orderDetail.groupBuy.unit }}</el-descriptions-item><el-descriptions-item label="状态">{{ statusLabel(orderDetail.status) }}</el-descriptions-item><el-descriptions-item v-if="orderDetail.pickupCode && orderDetail.fulfillmentMode !== 'IN_STOCK'" label="提货码"><strong class="pickup-number" :class="{ muted: !orderDetail.pickupCodeValid }">{{ orderDetail.pickupCode }}</strong><div class="muted">{{ orderDetail.pickupCodeValid ? '与客户出示的码及订单信息核对后提货' : '已失效，不可用于提货' }}</div></el-descriptions-item><el-descriptions-item label="收货人">{{ orderDetail.contactName }} / {{ orderDetail.contactPhone }}</el-descriptions-item><el-descriptions-item v-if="orderDetail.forwardWarehouse" label="收货前置仓">{{ orderDetail.forwardWarehouse.name }}<br />{{ orderDetail.forwardWarehouse.openingHours }}</el-descriptions-item><el-descriptions-item label="地址">{{ orderDetail.deliveryAddress }}</el-descriptions-item><el-descriptions-item label="订单备注">{{ orderDetail.remark || '无' }}</el-descriptions-item><el-descriptions-item label="支付状态">{{ paymentLabel(orderDetail.paymentStatus) }}</el-descriptions-item><el-descriptions-item v-if="orderDetail.paymentStatus === 'UNPAID'" label="付款截止">{{ new Date(Number(orderDetail.paymentExpiresAt)).toLocaleString() }}{{ orderDetail.groupBuy ? '（不晚于活动截止时间）' : '（创建后30分钟）' }}</el-descriptions-item><el-descriptions-item label="应付金额">¥{{ money(orderDetail.payableAmount) }}</el-descriptions-item></el-descriptions><h3>商品明细</h3><el-table :data="orderDetail.items || []"><el-table-column prop="productName" label="商品" /><el-table-column prop="quantity" label="数量" width="70" /><el-table-column label="金额" width="100"><template #default="{ row }">¥{{ money(row.lineAmount) }}</template></el-table-column></el-table>
      <section class="refund-panel" v-loading="refundBusy || refundLoading">
        <h3>退款处理</h3>
        <el-alert v-if="refundError" :title="refundError" type="error" :closable="false" />
        <template v-if="refund.status">
          <p><el-tag>{{ refundLabel(refund.status) }}</el-tag> 全额 ¥{{ money(refund.amountFen / 100) }}</p>
          <p>退款单号：{{ refund.outRefundNo }}</p><p>申请原因：{{ refund.reason }}</p>
          <p>申请人：{{ refund.requestedName }} · {{ dateTime(refund.requestedAt) }}</p>
          <p v-if="refund.reviewedAt">审核人：{{ refund.reviewedName }} · {{ dateTime(refund.reviewedAt) }} · {{ refund.reviewNote }}</p>
          <el-alert v-if="refund.lastError" :title="refund.lastError" type="warning" :closable="false" />
          <p v-if="refund.status === 'SUCCESS'">微信已确认退款成功：{{ dateTime(refund.successAt) }}</p>
          <el-form v-if="refund.status === 'REQUESTED'" label-position="top">
            <el-form-item label="审核意见"><el-input v-model="refundNote" type="textarea" maxlength="180" show-word-limit placeholder="说明同意或拒绝退款的依据" /></el-form-item>
            <el-button :disabled="refundBusy || refundLoading || !refundNote.trim()" @click="decideRefund(false)">拒绝申请</el-button><el-button type="primary" :disabled="refundBusy || refundLoading || !refundNote.trim()" @click="decideRefund(true)">审核通过并申请微信退款</el-button>
          </el-form>
          <el-button v-if="['APPROVED', 'PROCESSING', 'ABNORMAL'].includes(refund.status)" :disabled="refundBusy || refundLoading" @click="syncRefund">查询退款结果</el-button>
          <el-collapse v-if="refund.events?.length"><el-collapse-item title="退款记录"><p v-for="event in refund.events" :key="event.id">{{ dateTime(event.createdAt) }} · {{ event.actorName || '系统核验' }} · {{ event.note }}</p></el-collapse-item></el-collapse>
        </template>
        <el-form v-if="!refundError && ['PENDING_SHIPMENT','PENDING_PICKUP'].includes(orderDetail.status) && orderDetail.paymentStatus === 'PAID'" label-position="top">
          <p>仅支持未指派配送订单的全额退款。申请后暂停指派，审核通过后向微信提交，结果以查询核验为准。</p>
          <el-form-item label="退款原因"><el-input v-model="refundReason" type="textarea" maxlength="80" show-word-limit placeholder="简要说明退款原因（最多80字节，约26个汉字）" /></el-form-item>
          <el-button type="primary" :disabled="refundBusy || refundLoading || !refundReason.trim()" @click="applyRefund">申请全额退款 ¥{{ money(orderDetail.payableAmount) }}</el-button>
        </el-form>
        <p v-else-if="!refund.status && !refundError">当前订单不符合已支付且未指派配送的退款条件。</p>
      </section>
    </template></el-drawer>

    <el-dialog v-model="proofDialog" title="配送照片" width="min(760px, 94vw)"><template v-if="proofTask">
      <p>订单：{{ proofTask.orderNo }}</p><p v-if="proofTask.signedName">签收人：{{ proofTask.signedName }}</p>
      <section v-for="group in [{ title: '送达照片', files: proofTask.deliveryProofUrls || [] }, { title: '取货照片', files: proofTask.pickupProofUrls || [] }]" :key="group.title" class="proof-group"><h3>{{ group.title }}</h3>
        <div v-if="group.files.length" class="proof-grid"><template v-for="file in group.files" :key="file"><el-image v-if="proofUrls[file]" :src="proofUrls[file]" :preview-src-list="group.files.map(key => proofUrls[key]).filter(Boolean)" preview-teleported fit="contain" :alt="group.title + '，点击放大'" /><span v-else class="muted">{{ proofErrors[file] ? '照片加载失败，请关闭后刷新重试' : '照片加载中' }}</span></template></div>
        <p v-else class="muted">{{ proofTask.proofsPurgedAt ? '送达已满30天，照片已自动清理' : '尚未上传' }}</p>
      </section><p class="muted">点击照片可放大查看。送达照片及相关凭证在送达30天后自动清理。</p>
    </template></el-dialog>

    <el-dialog v-model="assignDialog" title="指派配送员" width="560px"><el-form label-width="110px">
      <el-form-item label="订单编号">{{ assignForm.orderNo }}</el-form-item>
      <el-form-item label="配送员" required><el-select v-model="assignForm.courierId" style="width:100%"><el-option v-for="item in couriers" :key="item.id" :label="`${item.name} · ${item.vehicleNo || item.phone}`" :value="item.id" :disabled="!item.available || item.status !== 'ACTIVE'" /></el-select></el-form-item>
      <template v-if="assignForm.audience === 'consumer'">
        <el-form-item label="送达前置仓" required><el-select v-model="assignForm.destinationWarehouseId" placeholder="请选择送达前置仓" filterable style="width:100%" @change="selectDispatchWarehouse">
          <el-option-group v-for="group in dispatchGroups" :key="group.id" :label="group.name">
            <el-option v-for="point in group.rows" :key="point.id" :label="point.name + (point.original ? '（客户原选）' : '')" :value="point.id" />
          </el-option-group>
        </el-select></el-form-item>
        <el-form-item label="送达地址"><span>{{ dispatchDestination?.address || '选择前置仓后自动带出' }}</span></el-form-item>
        <el-alert v-if="assignForm.destinationWarehouseId && assignForm.destinationWarehouseId !== assignForm.originalWarehouseId" title="改选后，订单所属前置仓和客户、配送员看到的收货地址会同步更新。" type="warning" :closable="false" show-icon style="margin-bottom:16px" />
      </template>
      <el-form-item v-else label="送达地址">{{ assignForm.deliveryAddress }}</el-form-item>
      <el-form-item label="历史取货地址"><el-select v-model="pickupAddressId" clearable filterable placeholder="选择已使用的仓库地址" style="width:100%" @change="selectPickupAddress"><el-option v-for="item in pickupAddresses" :key="item.id" :value="item.id" :label="item.name + ' · ' + item.address" /></el-select><small class="muted">新地址在确认指派后自动保存。</small></el-form-item>
      <el-form-item label="取货仓库" required><el-input v-model="assignForm.warehouseName" maxlength="120" placeholder="配送员出发取货的仓库名称" /></el-form-item>
      <el-form-item label="取货地址" required><el-input v-model="assignForm.warehouseAddress" maxlength="255" placeholder="配送员到哪里取货" /></el-form-item>
      <el-form-item label="配送时段"><el-input v-model="assignForm.deliveryWindow" maxlength="80" /></el-form-item>
      <el-form-item label="预计里程"><el-input-number v-model="assignForm.distanceKm" :min="0" :max="999999.99" :precision="1" /> km</el-form-item>
    </el-form><template #footer><el-button @click="assignDialog=false">取消</el-button><el-button type="primary" :loading="saving" @click="saveAssignment">确认指派</el-button></template></el-dialog>

    <el-dialog v-model="couponDialog" :title="couponForm.id ? '编辑优惠券' : '新增优惠券'" width="620px"><el-alert v-if="couponConflict" title="优惠券已被修改。本次输入保留，请关闭窗口，核对刷新后的列表再重新编辑。" type="warning" :closable="false" show-icon /><el-form label-width="96px"><el-form-item label="名称" required><el-input v-model="couponForm.name" maxlength="120" /></el-form-item><el-row :gutter="16"><el-col :span="12"><el-form-item label="适用账号"><el-select v-model="couponForm.audience"><el-option label="全部" value="all" /><el-option label="企业" value="business" /><el-option label="个人" value="consumer" /></el-select></el-form-item></el-col><el-col :span="12"><el-form-item label="状态"><el-select v-model="couponForm.status"><el-option label="启用" value="ACTIVE" /><el-option label="停用" value="INACTIVE" /></el-select></el-form-item></el-col></el-row><el-row :gutter="16"><el-col :span="12"><el-form-item label="使用门槛"><el-input-number v-model="couponForm.thresholdAmount" :min="0" :precision="2" /></el-form-item></el-col><el-col :span="12"><el-form-item label="优惠金额"><el-input-number v-model="couponForm.discountAmount" :min="0.01" :precision="2" /></el-form-item></el-col></el-row><el-form-item label="有效期" required><el-date-picker v-model="couponDates" type="datetimerange" value-format="YYYY-MM-DD HH:mm:ss" range-separator="至" start-placeholder="开始时间" end-placeholder="结束时间" /></el-form-item></el-form><template #footer><el-button @click="couponDialog=false">取消</el-button><el-button type="primary" :loading="saving" :disabled="couponConflict" @click="saveCoupon">保存</el-button></template></el-dialog>

    <el-dialog v-model="grantDialog" title="发放优惠券" width="min(580px, 95%)"><el-form label-width="100px" :disabled="saving"><el-form-item label="优惠券">{{ grantForm.name }}</el-form-item><el-form-item label="派送方式"><el-select v-model="grantForm.mode"><el-option label="按客户序号派送" value="INDIVIDUAL" /><el-option label="按前置仓派送" value="WAREHOUSE" /><el-option label="注册完成后自动派送" value="REGISTRATION" /></el-select></el-form-item>
      <el-form-item v-if="grantForm.mode === 'INDIVIDUAL'" label="客户序号" required><el-input v-model="grantForm.idsText" type="textarea" placeholder="客户列表中的ID，多个序号用逗号分隔" /></el-form-item>
      <template v-if="grantForm.mode === 'WAREHOUSE'">
        <el-form-item label="前置仓" required>
          <el-select v-model="grantForm.warehouseId" filterable>
            <el-option-group v-for="group in grantGroups" :key="group.id" :label="group.name">
              <el-option v-for="point in group.rows" :key="point.id" :value="point.id" :label="point.name" />
            </el-option-group>
          </el-select>
        </el-form-item>
        <p class="muted">向在该仓有未取消订单的全部个人客户派送；同一客户不会重复获得同一张券。</p>
      </template>
      <template v-if="grantForm.mode === 'REGISTRATION'"><el-form-item label="自动派送"><el-switch v-model="grantForm.enabled" /></el-form-item><p class="muted">新客户首次完成姓名、手机号资料后自动获得适用的有效优惠券；不向历史客户补发。该功能不代表身份证实名认证。</p></template>
    </el-form><template #footer><el-button :disabled="saving" @click="grantDialog=false">取消</el-button><el-button type="primary" :loading="saving" @click="saveGrant">{{ grantForm.mode === 'REGISTRATION' ? '保存设置' : '确认发放' }}</el-button></template></el-dialog>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as api from '@/api/qicai'
import { getToken } from '@/utils/auth'
import { useLiveRefresh } from '@/utils/liveRefresh'
import { checkAdminUpdate } from '@/utils/adminUpdate'
import { saveAs } from 'file-saver'
import BrandManager from './BrandManager.vue'
import FoodCategoryManager from './FoodCategoryManager.vue'
const foodDrawer = ref(false), foodCategories = ref([])
async function loadFoods() { try { foodCategories.value = (await api.listFoodCategories()).data } catch (error) { handleError(error) } }
import StockReceipts from './StockReceipts.vue'
import PurchaseBadge from './PurchaseBadge.vue'
import { beijingDate } from './commissionFormat'
const stockPanel = ref(null)
async function stockList(params) { return (await api.stockReceipts(params)).data }
import StoreSettings from './StoreSettings.vue'
import ArrivalNoticeSettings from './ArrivalNoticeSettings.vue'
import GroupBuyManager from './GroupBuyManager.vue'
import WarehouseManager from './WarehouseManager.vue'
import WarehouseGroups from './WarehouseGroups.vue'
import GroupDirectory from './GroupDirectory.vue'
import { districtOf, groupWarehouses } from './warehouseDistrict'
const orderDistrict = ref(null), orderDistrictQuery = ref('')
import SalesManager from './SalesManager.vue'
const salesDrawer = ref(false), salesDialog = ref(false), salesAccounts = ref([]), salesCustomer = ref(null), salesOwner = ref(null)
const orderAudience = ref('consumer'), orderWarehouse = ref(null), orderFolders = ref([])
const warehouseName = computed(() => orderFolders.value.find(row => row.id === orderWarehouse.value)?.name || '前置仓订单')
const groupBuyDrawer = ref(false)
const warehouseDrawer = ref(false)

const brandDrawer = ref(false), brands = ref([])
async function loadBrands() { try { const response = await api.listBrands(); brands.value = response.data } catch (error) { if (!error?.qicaiHandled) throw error } }

const route = useRoute()
const section = computed(() => route.meta.section || 'dashboard')
const titles = { dashboard: ['经营概览', '实时汇总客户、订单与配送状态'], customers: ['客户与企业审核', '管理 B/C 注册资料及企业准入'], products: ['商品与双端价格', 'B/C 两套价格仅由服务端按身份返回'], couriers: ['配送员管理', '创建配送账号、维护车辆与接单状态'], orders: ['订单管理', '管理订送与现货订单，核对付款、提货码及配送状态'], deliveries: ['配送调度', '跟踪配送员任务和签收凭证'], coupons: ['优惠券', '创建、编辑、停用并向客户发券'] }
const sectionTitle = computed(() => titles[section.value][0])
const sectionCopy = computed(() => {
  if (section.value === 'dashboard') return '前置仓按区县管理，商品按食品大类浏览'
  if (section.value === 'products') return '选择食品大类后查看商品、价格和库存'
  return titles[section.value][1]
})
function refreshPageData() {
  stockPanel.value?.reload()
  checkAdminUpdate()
  load()
}
const loading = ref(false)
let loadSequence = 0
const saving = ref(false)
const rows = ref([])
const proofUrls = ref({})
const proofErrors = ref({})
const proofDialog = ref(false), proofTask = ref(null), deletingDelivery = ref(false), exporting = ref(false)
const dispatchWarehouses = ref([]), pickupAddresses = ref([]), pickupAddressId = ref(null)
function selectPickupAddress(id) { const item = pickupAddresses.value.find(row => row.id === id); if (item) { assignForm.warehouseName = item.name; assignForm.warehouseAddress = item.address } }
const dispatchGroups = computed(() => groupWarehouses(dispatchWarehouses.value))
const dispatchDestination = computed(() => dispatchWarehouses.value.find(point => point.id === assignForm.destinationWarehouseId))
function openProofs(row) { proofTask.value = row; proofDialog.value = true }
function canDeleteDelivery(row) { return ['WAITING_ASSIGN', 'ASSIGNED', 'DELIVERED'].includes(row.status) || row.status === 'EXCEPTION' && row.exceptionFrom === 'ASSIGNED' }
async function removeDelivery(row) {
  const delivered = row.status === 'DELIVERED'
  if (!await confirm(delivered ? '确认删除这条已送达的调度记录？订单和结算记录保留，照片仍按送达30天后清理。' : '确认撤回并删除这条未取货任务？订单将恢复待发货，可重新指派；原配送员会收到撤回通知。', '删除配送任务')) return
  deletingDelivery.value = true
  try { await api.deleteDelivery(row.id, row.version); ElMessage.success(delivered ? '配送记录已删除' : '任务已撤回，订单恢复待发货'); await load() }
  catch (error) { handleError(error); if (error?.response?.status === 409) await load() }
  finally { deletingDelivery.value = false }
}
async function exportOrders() {
  if (exporting.value || orderWarehouse.value === null) return
  const token = getToken(), filename = warehouseName.value.replace(/[\\/:*?"<>|]/g, '_') + '-订单.xlsx'
  const query = { forwardWarehouseId: orderWarehouse.value, keyword: filters.keyword, status: filters.status }
  exporting.value = true
  try {
    const blob = await api.exportWarehouseOrders(query)
    if (getToken() !== token) return
    if (!blob.type.includes('spreadsheetml')) { const response = JSON.parse(await blob.text()); throw new Error(response.msg || '订单导出失败') }
    saveAs(blob, filename); ElMessage.success('已导出该仓符合筛选条件的全部订单，含商品明细')
  } catch (error) { if (!error?.qicaiHandled) ElMessage.error(error.message || '订单导出失败') }
  finally { exporting.value = false }
}
const total = ref(0)
const dashboard = ref({})
const revenuePeriod = ref('all'), revenueRange = ref(null)
function changeRevenue(period, dates = null) {
  revenuePeriod.value = period
  revenueRange.value = dates
  dashboard.value.revenue = null
  return load()
}
function selectRevenueRange(dates) {
  return dates?.length === 2 ? changeRevenue('custom', dates) : changeRevenue('all')
}
function revenueParams() {
  if (revenuePeriod.value !== 'custom') {
    const today = beijingDate()
    revenueRange.value = revenuePeriod.value === 'all' ? null :
      [revenuePeriod.value === 'today' ? today : today.slice(0, 8) + '01', today]
  }
  const dates = revenueRange.value
  return dates ? { start: dates[0], end: dates[1] } : undefined
}
const filters = reactive({ keyword: '', audience: '', status: '', pageNum: 1, pageSize: 20 })
const customerStatuses = [{ label: '待审核', value: 'PENDING' }, { label: '已启用', value: 'ACTIVE' }, { label: '未通过', value: 'REJECTED' }, { label: '已停用', value: 'DISABLED' }]
const orderStatuses = [{ label: '待支付', value: 'PENDING_PAYMENT' }, { label: '待成团', value: 'PENDING_GROUP' }, { label: '拼团退款', value: 'GROUP_FAILED' }, { label: '待发货', value: 'PENDING_SHIPMENT' }, { label: '待取货', value: 'ASSIGNED' }, { label: '已取货', value: 'PICKED_UP' }, { label: '配送中', value: 'IN_DELIVERY' }, { label: '已完成', value: 'COMPLETED' }, { label: '已取消', value: 'CANCELLED' }]
const deliveryStatuses = [{ label: '待分配', value: 'WAITING_ASSIGN' }, { label: '待取货', value: 'ASSIGNED' }, { label: '已取货', value: 'PICKED_UP' }, { label: '配送中', value: 'IN_DELIVERY' }, { label: '已送达', value: 'DELIVERED' }, { label: '异常', value: 'EXCEPTION' }]
const productDialog = ref(false)
const productGroup = ref(null), categoryQuery = ref(''), productLoadFailed = ref(false)
const overviewFilters = ref(null)
const categoryFolders = computed(() => rows.value
  .filter(item => item.name?.toLowerCase().includes(categoryQuery.value.trim().toLowerCase()))
  .map(item => ({
    ...item, image: item.imageUrl ? imageSource(item.imageUrl) : '', hidden: !item.visible,
    summary: '上架 ' + item.active + ' · 下架 ' + (item.total - item.active)
  })))
function openCategory(group) {
  overviewFilters.value = { ...filters }
  productGroup.value = group
  filters.pageNum = 1
  rows.value = []
  total.value = 0
  load()
}
function backToCategories() {
  productGroup.value = null
  Object.assign(filters, overviewFilters.value)
  rows.value = []
  total.value = 0
  load()
}
const productForm = reactive({})
const commissionFields = [{ key: 'warehouseRate', label: '前置仓分成' }, { key: 'courierRate', label: '配送员分成' }]
const originalRate = ref(null)
const imageUploading = ref(false)
let productEditSequence = 0
const imageSource = (url) => `${String(import.meta.env.VITE_APP_BASE_API || '').replace(/\/$/, '')}${url}`
async function chooseProductImage(upload) {
  const file = upload.raw
  if (!file) return
  const form = productEditSequence
  imageUploading.value = true
  try { const response = await api.uploadProductImage(file); if (productDialog.value && productEditSequence === form) productForm.imageUrl = response.data.imageUrl }
  catch (error) { handleError(error) }
  finally { imageUploading.value = false }
}
const courierDialog = ref(false)
const courierForm = reactive({})
const orderDrawer = ref(false)
const orderDetail = ref({})
const refund = ref({})
const refundReason = ref('')
const refundNote = ref('')
const refundBusy = ref(false)
const refundLoading = ref(false)
let refundReadSequence = 0
const refundError = ref('')
let detailSequence = 0
let detailToken = ''
const assignDialog = ref(false)
const assignForm = reactive({})
const couriers = ref([])
const couponDialog = ref(false)
const couponConflict = ref(false)
const couponForm = reactive({})
const couponDates = ref([])
const grantDialog = ref(false)
const grantForm = reactive({})

const metrics = computed(() => [
  { label: '客户总数', value: dashboard.value.customers || 0, note: `待审企业 ${dashboard.value.pendingEnterprises || 0}` },
  { label: '商品数量', value: dashboard.value.products || 0, note: 'B/C 价格独立' },
  { label: '订单总数', value: dashboard.value.orders || 0, note: `待发货 ${dashboard.value.pendingOrders || 0}` },
  { label: '配送进行中', value: dashboard.value.activeDeliveries || 0, note: '三端状态同步' }
])

function audienceLabel(value) { return value === 'business' ? '企业客户' : value === 'consumer' ? '个人客户' : value }
function statusLabel(value) { return ({ PENDING: '待审核', ACTIVE: '已启用', REJECTED: '未通过', DISABLED: '已停用', INACTIVE: '已下架', PENDING_PAYMENT: '待支付', PENDING_GROUP: '待成团', GROUP_FAILED: '拼团退款', PENDING_PICKUP: '历史待核对', PENDING_SHIPMENT: '待发货', ASSIGNED: '待取货', PICKED_UP: '已取货', IN_DELIVERY: '配送中', COMPLETED: '已完成', CANCELLED: '已取消', WAITING_ASSIGN: '待分配', DELIVERED: '已送达', EXCEPTION: '异常' })[value] || value }
function statusType(value) { if (['ACTIVE', 'COMPLETED', 'DELIVERED'].includes(value)) return 'success'; if (['REJECTED', 'DISABLED', 'CANCELLED', 'EXCEPTION'].includes(value)) return 'danger'; if (['PENDING', 'PENDING_SHIPMENT', 'ASSIGNED', 'PICKED_UP', 'IN_DELIVERY'].includes(value)) return 'warning'; return 'info' }
function paymentLabel(value) { return ({ UNPAID: '待支付', PAID: '已支付', CLOSED: '已关闭', NOT_REQUIRED: '原有结算方式', NO_PAYMENT_REQUIRED: '无需付款', REFUND_REVIEW: '退款待审核', REFUNDING: '退款处理中', REFUNDED: '已退款' })[value] || '待核查' }
function refundLabel(value) { return ({ REQUESTED: '等待审核', APPROVED: '已审核待提交', PROCESSING: '微信退款处理中', SUCCESS: '退款成功', REJECTED: '审核未通过', CLOSED: '微信退款已关闭', ABNORMAL: '退款异常，需运营核查' })[value] || value }
function money(value) { return Number(value || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
function dateTime(value) { return String(value || '-').replace('T', ' ') }
function releaseProofs() {
  proofDialog.value = false; proofTask.value = null
  Object.values(proofUrls.value).forEach(url => URL.revokeObjectURL(url))
  proofUrls.value = {}
  proofErrors.value = {}
}
async function loadProofs(deliveries, sequence) {
  const files = [...new Set(deliveries.flatMap(row => [...(row.pickupProofUrls || []), ...(row.deliveryProofUrls || [])]))]
  for (const file of Object.keys(proofUrls.value)) {
    if (files.includes(file)) continue
    URL.revokeObjectURL(proofUrls.value[file])
    delete proofUrls.value[file]
    delete proofErrors.value[file]
  }
  await Promise.all(files.filter(file => !proofUrls.value[file]).map(async file => {
    try {
      const blob = await api.getProofImage(file)
      if (!blob.type?.startsWith('image/')) throw new Error('凭证返回内容不是图片')
      if (sequence === loadSequence) {
        delete proofErrors.value[file]
        proofUrls.value[file] = URL.createObjectURL(blob)
      }
    } catch (error) {
      if (sequence === loadSequence) proofErrors.value[file] = true
      if (!error?.qicaiHandled) ElMessage.error(error.message || '凭证加载失败')
    }
  }))
}
function handleError(error) { if (!error?.qicaiHandled) throw error }
async function confirm(message, title) { try { await ElMessageBox.confirm(message, title, { type: 'warning' }); return true } catch (error) { if (error === 'cancel' || error === 'close') return false; throw error } }
function resetObject(target, value) { Object.keys(target).forEach(key => delete target[key]); Object.assign(target, value) }
function params() { return { ...filters } }

let appliedFilters = ''
const refreshFailed = ref(false)
const refreshLive = useLiveRefresh(() => {
  if (saving.value || refundBusy.value || exporting.value || deletingDelivery.value) return
  // Leave in-progress edits, proof previews and unapplied search terms alone.
  if ([productDialog, salesDialog, courierDialog, couponDialog, grantDialog, assignDialog, proofDialog,
       orderDrawer, warehouseDrawer, groupBuyDrawer, foodDrawer, brandDrawer, salesDrawer].some(flag => flag.value)) return
  if (JSON.stringify(filters) !== appliedFilters) return
  return load(true)
}, 15000, loading)

async function load(silent = false) {
  const sequence = ++loadSequence
  const requestedSection = section.value
  const background = silent === true
  if (!background) {
    appliedFilters = JSON.stringify(filters)
    loading.value = true
  }
  let failed = false
  try {
    let response
    if (requestedSection === 'dashboard') {
      response = await api.getDashboard(background, revenueParams())
      if (sequence === loadSequence) dashboard.value = response.data || {}
      return
    }
    if (requestedSection === 'customers') response = await api.listCustomers(params(), background)
    if (requestedSection === 'products') {
      productLoadFailed.value = false
      const categoryId = productGroup.value?.id
      if (!categoryId) {
        const result = await api.listProductGroups({ keyword: filters.keyword, status: filters.status }, background)
        if (sequence === loadSequence) rows.value = result.data || []
        return
      }
      response = await api.listProducts({ ...params(), foodCategoryId: categoryId }, background)
      if (sequence === loadSequence && filters.pageNum > 1 && !response.data?.rows?.length) {
        filters.pageNum = Math.max(1, Math.ceil((response.data?.total || 0) / filters.pageSize))
        return load()
      }
    }
    if (requestedSection === 'couriers') {
      response = await api.listCouriers(background)
      if (sequence === loadSequence) { rows.value = response.data || []; total.value = rows.value.length }
      return
    }
    if (requestedSection === 'orders') {
      if (orderAudience.value === 'consumer' && orderWarehouse.value === null) {
        response = await api.listOrderWarehouses(background)
        if (sequence === loadSequence) { orderFolders.value = response.data || []; rows.value = []; total.value = 0 }
        return
      }
      response = await api.listOrders({ ...params(), audience: orderAudience.value, forwardWarehouseId: orderAudience.value === 'consumer' ? orderWarehouse.value : undefined }, background)
    }
    if (requestedSection === 'deliveries') response = await api.listDeliveries(params(), background)
    if (requestedSection === 'coupons') response = await api.listCoupons(params(), background)
    if (sequence !== loadSequence) return
    if (!background) releaseProofs()
    rows.value = response.data?.rows || []
    total.value = response.data?.total || 0
    if (requestedSection === 'deliveries') await loadProofs(rows.value, sequence)
  } catch (error) {
    failed = true
    if (background) return
    if (requestedSection === 'products' && sequence === loadSequence) {
      rows.value = []
      total.value = 0
      productLoadFailed.value = true
    }
    handleError(error)
  } finally {
    if (sequence === loadSequence) { loading.value = false; refreshFailed.value = failed }
  }
}
function selectOrderAudience(value) { orderAudience.value = value; orderWarehouse.value = null; resetFilters() }
function openOrderWarehouse(row) { orderWarehouse.value = row.id; resetFilters() }
function backToWarehouses() { orderWarehouse.value = null; resetFilters() }
async function assignSales(row) {
  try { const response = await api.listSales(); salesAccounts.value = response.data.filter(user => user.status === '0'); salesCustomer.value = { ...row }; salesOwner.value = row.salesUserId ?? null; salesDialog.value = true } catch (error) { handleError(error) }
}
async function saveSalesOwner() {
  if (saving.value) return
  saving.value = true
  try { await api.assignCustomerSales(salesCustomer.value.id, { salesUserId: salesOwner.value ?? null, version: salesCustomer.value.version }); salesDialog.value = false; ElMessage.success('客户归属已保存'); await load() } catch (error) { handleError(error) } finally { saving.value = false }
}
function search() { filters.pageNum = 1; load() }
function resetFilters() {
  if (section.value === 'products' && !productGroup.value) categoryQuery.value = ''
  Object.assign(filters, { keyword: '', audience: '', status: '', pageNum: 1, pageSize: 20 }); load() }

async function changeCustomer(row, status) { if (!await confirm(`确认将“${row.companyName || row.contactName}”设置为${statusLabel(status)}？`, '客户状态确认')) return; try { await api.reviewCustomer(row.id, status, row.version); ElMessage.success('客户状态已同步'); await load() } catch(error) { handleError(error); if (error?.response?.status === 409) { ElMessage.warning('客户资料已变化，已刷新列表，请核对后重新审核'); await load() } } }
function savedRateFor(unit) {
  const name = unit.trim()
  return productForm.commissionRates?.find(rate => rate.unit === name)
    || (originalRate.value?.unit === name ? originalRate.value : null)
}
function resetRatesForUnit(unit) {
  const previous = savedRateFor(unit)
  for (const { key } of commissionFields) productForm[key] = previous?.[key]
}
function openProduct(row) {
  originalRate.value = row ? { unit: row.consumerUnit || row.unit, warehouseRate: row.warehouseRate, courierRate: row.courierRate } : null
  loadFoods(); loadBrands(); productEditSequence++; resetObject(productForm, row ? { ...row, sortOrder: row.sortOrder ?? 9999, memberPrice: row.memberPrice ?? row.consumerPrice, businessName: row.businessName || row.name, consumerName: row.consumerName || row.name, businessUnit: row.businessUnit || row.unit, consumerUnit: row.consumerUnit || row.unit, brandId: row.brandId ?? null } : { foodCategoryId: productGroup.value?.id ?? 1, brandId: null, imageUrl: '', sku: '', name: '', businessName: '', consumerName: '', subtitle: '', category: '', unit: '件', businessUnit: '件', consumerUnit: '件', stock: 0, businessPrice: null, consumerPrice: null, memberPrice: null, status: 'ACTIVE', sortOrder: 9999 }); productDialog.value = true }
async function saveProduct() {
  if (saving.value || imageUploading.value) return
  const form = productForm
  if (!form.sku || !form.businessName?.trim() || !form.consumerName?.trim() || !form.category || !form.businessUnit?.trim() || !form.consumerUnit?.trim()) {
    return ElMessage.warning('请填写完整商品信息')
  }
  if (!(form.consumerPrice > 0) || !(form.businessPrice > 0)) {
    return ElMessage.warning('请填写有效的B端价和C端零售价')
  }
  const entered = commissionFields.filter(({ key }) => form[key] != null && form[key] !== '')
  if (entered.some(({ key }) => !/^[0-9]{1,10}([.][0-9]{1,2})?$/.test(String(form[key])))) {
    return ElMessage.warning('分成金额不能为负数，整数最多 10 位，最多保留两位小数')
  }
  if (entered.length === 1 || (!entered.length && savedRateFor(form.consumerUnit)?.warehouseRate != null)) {
    return ElMessage.warning('请填写前置仓和配送员两项分成，不分成请填 0')
  }
  const memberPrice = form.memberPrice ?? form.consumerPrice
  if (!(memberPrice > 0) || memberPrice > form.consumerPrice) {
    return ElMessage.warning('会员价必须大于零，且不能高于零售价')
  }
  saving.value = true
  try {
    const data = { ...form, memberPrice, name: form.consumerName.trim(), unit: form.unit || form.consumerUnit, brandId: form.brandId ?? null }
    delete data.commissionRates
    if (entered.length === 0) { delete data.warehouseRate; delete data.courierRate }
    if (form.id) await api.updateProduct(form.id, data)
    else await api.createProduct(data)
    productDialog.value = false
    ElMessage.success('商品已保存')
    await load()
  } catch (error) {
    handleError(error)
  } finally {
    saving.value = false
  }
}
async function removeProduct(row) { if (!await confirm(`确认删除商品“${row.name}”？删除后用户端将不可见。`, '删除确认')) return; try { await api.deleteProduct(row.id); ElMessage.success('商品已软删除'); await load() } catch(error) { handleError(error) } }
function openCourier(row) { resetObject(courierForm, row ? { ...row, available: Boolean(row.available), password: '' } : { name: '', phone: '', password: '', vehicleNo: '', status: 'ACTIVE', available: true }); courierDialog.value = true }
async function saveCourier() { if (saving.value) return; if (!courierForm.name || !/^1[3-9]\d{9}$/.test(courierForm.phone) || (!courierForm.id && String(courierForm.password || '').length < 8)) return ElMessage.warning('请填写姓名、正确手机号和至少 8 位密码'); saving.value = true; try { if (courierForm.id) await api.updateCourier(courierForm.id, courierForm); else await api.createCourier(courierForm); courierDialog.value = false; ElMessage.success('配送员资料已保存'); await load() } catch(error) { handleError(error) } finally { saving.value = false } }
async function removeCourier(row) { if (!await confirm(`确认删除配送员“${row.name}”？该账号将立即退出并停止接单。`, '删除确认')) return; try { await api.deleteCourier(row.id); ElMessage.success('配送员已停用并归档'); await load() } catch(error) { handleError(error) } }
function sameRefundSession(token) {
  if (token && token === getToken()) return true
  ++detailSequence; ++refundReadSequence; refundLoading.value = false; orderDrawer.value = false; orderDetail.value = {}; refund.value = {}
  ElMessage.warning('登录会话已变化，请重新打开订单后操作'); return false
}
function onsiteStatus(order) {
  if (order.status !== 'COMPLETED') return '仓内现货'
  return order.paymentStatus === 'PAID' ? '现场提货已付款' : '现场提货已完成 · 无需付款'
}
async function showOrder(row) {
  if (refundBusy.value) return
  const sequence = ++detailSequence; const token = getToken(); detailToken = token
  refundLoading.value = true; ++refundReadSequence; refundReason.value = ''; refundNote.value = ''; refundError.value = ''; refund.value = {}; orderDetail.value = {}
  try { const response = await api.getOrder(row.id); if (sequence !== detailSequence || !sameRefundSession(token)) return; orderDetail.value = response.data || {}; orderDrawer.value = true; await reloadRefund(row.id, sequence, token) }
  catch(error) { if (sequence === detailSequence) refundLoading.value = false; if (sameRefundSession(token)) handleError(error) }
}
async function reloadRefund(id, sequence = detailSequence, token = detailToken) {
  if (!sameRefundSession(token)) return
  const readSequence = ++refundReadSequence; refundLoading.value = true
  try { const response = await api.getRefund(id); if (sequence === detailSequence && readSequence === refundReadSequence && sameRefundSession(token)) refund.value = response.data || {} }
  catch(error) { if (sequence === detailSequence && readSequence === refundReadSequence && sameRefundSession(token)) { refundError.value = '退款记录读取失败，请关闭详情后重试'; handleError(error) } }
  finally { if (sequence === detailSequence && readSequence === refundReadSequence) refundLoading.value = false }
}
async function mutateRefund(action, token = detailToken, id = orderDetail.value.id) {
  if (refundBusy.value || refundLoading.value || !sameRefundSession(token) || id !== orderDetail.value.id) return
  ++refundReadSequence; refundBusy.value = true
  try {
    const response = await action(id); if (!sameRefundSession(token)) return
    refund.value = response.data || {}; refundNote.value = ''; ElMessage.info(refund.value.status === 'SUCCESS' ? '微信已确认退款成功' : `退款记录已更新：${refundLabel(refund.value.status)}`)
    const order = await api.getOrder(id); if (!sameRefundSession(token)) return; orderDetail.value = order.data || {}; await load()
  } catch(error) {
    if (!sameRefundSession(token)) return
    await reloadRefund(id); if (!sameRefundSession(token)) return
    const order = await api.getOrder(id); if (!sameRefundSession(token)) return; orderDetail.value = order.data || {}; handleError(error)
  } finally { refundBusy.value = false }
}
async function applyRefund() {
  if (!refundReason.value.trim() || refundBusy.value || refundLoading.value || !sameRefundSession(detailToken)) return
  const reason = refundReason.value.trim()
  if (new TextEncoder().encode(reason).length > 80) return ElMessage.warning('退款原因最多80字节，请简要填写')
  return mutateRefund(id => api.requestRefund(id, { reason }))
}
async function decideRefund(approved) {
  if (!refundNote.value.trim() || refundBusy.value || refundLoading.value || !sameRefundSession(detailToken)) return
  const token = detailToken, id = orderDetail.value.id, outRefundNo = refund.value.outRefundNo, note = refundNote.value.trim()
  if (approved && !await confirm(`审核通过后将向微信申请全额退款 ¥${money(refund.value.amountFen / 100)}。确认继续？`, '审核退款')) return
  if (!sameRefundSession(token) || id !== orderDetail.value.id || outRefundNo !== refund.value.outRefundNo) return
  return mutateRefund(orderId => api.reviewRefund(orderId, { approved, outRefundNo, note }), token, id)
}
async function syncRefund() { return mutateRefund(id => api.refreshRefund(id)) }
async function removeOrder(row) { if (!await confirm(`确认删除错误订单 ${row.orderNo}？删除后不再显示在订单列表，保留支付与操作记录供核查。`, '删除订单')) return; try { await api.deleteOrder(row.id, row.version); ElMessage.success('错误订单已删除'); await load() } catch(error) { handleError(error) } }
async function cancel(row) { if (!await confirm(`确认取消订单 ${row.orderNo}？库存将自动回补。`, '取消订单')) return; try { await api.cancelOrder(row.id); ElMessage.success('订单已取消，库存已回补'); await load() } catch(error) { handleError(error) } }
function selectDispatchWarehouse() { assignForm.destinationWarehouseVersion = dispatchDestination.value?.version }
async function openAssign(row) {
  const sequence = loadSequence, token = getToken()
  try {
    const [people, detail, points, addresses] = await Promise.all([api.listCouriers(), api.getOrder(row.id), api.listForwardWarehouses(), api.listPickupAddresses()])
    if (sequence !== loadSequence || token !== getToken() || section.value !== 'orders') return
    const order = detail.data, original = order.forwardWarehouse
    couriers.value = people.data || []
    dispatchWarehouses.value = order.groupBuy ? [] : (points.data || []).filter(point => point.status === 'ACTIVE' && point.id !== original?.id)
    if (original) {
      const current = points.data?.find(p => p.id === original.id)
      dispatchWarehouses.value.unshift({ ...original, district: districtOf(current || original), original: true })
    }
    resetObject(assignForm, { orderId: order.id, orderNo: order.orderNo, orderVersion: order.version, audience: order.audience, originalWarehouseId: original?.id, destinationWarehouseId: order.audience === 'consumer' ? original?.id : undefined, destinationWarehouseVersion: original?.version, deliveryAddress: order.deliveryAddress, courierId: couriers.value.find(item => item.available && item.status === 'ACTIVE')?.id, warehouseName: '', warehouseAddress: '', deliveryWindow: '', distanceKm: 0 })
    pickupAddresses.value = addresses.data || []; pickupAddressId.value = null
    assignDialog.value = true
  } catch (error) { handleError(error) }
}
async function saveAssignment() { if (saving.value) return; if (assignForm.audience === 'consumer' && !assignForm.destinationWarehouseId) return ElMessage.warning('请选择送达前置仓'); if (!assignForm.courierId || !assignForm.warehouseName?.trim() || !assignForm.warehouseAddress?.trim()) return ElMessage.warning('请选择配送员并填写实际仓库名称和取货地址'); saving.value = true; try { await api.assignDelivery(assignForm); assignDialog.value = false; ElMessage.success('配送任务已下发，站内通知已发送至该配送员工作台'); await load() } catch { /* request interceptor displays server validation */ } finally { saving.value = false } }
function openCoupon(row) { couponConflict.value = false; resetObject(couponForm, row ? { ...row } : { name: '', audience: 'all', thresholdAmount: 0, discountAmount: 0.01, status: 'ACTIVE' }); couponDates.value = row ? [dateTime(row.validFrom), dateTime(row.validTo)] : []; couponDialog.value = true }
async function saveCoupon() { if (saving.value || couponConflict.value) return; if (!couponForm.name || !Array.isArray(couponDates.value) || couponDates.value.length !== 2 || couponDates.value.some(value => !value)) return ElMessage.warning('请填写名称与完整有效期'); const data = { ...couponForm, validFrom: couponDates.value[0], validTo: couponDates.value[1] }; saving.value = true; try { if (couponForm.id) await api.updateCoupon(couponForm.id, data); else await api.createCoupon(data); couponDialog.value = false; ElMessage.success('优惠券已保存'); await load() } catch(error) { handleError(error); if (error?.response?.status === 409) { couponConflict.value = true; await load() } } finally { saving.value = false } }
async function removeCoupon(row) { if (!await confirm(`确认删除优惠券“${row.name}”？`, '删除确认')) return; try { await api.deleteCoupon(row.id, row.version); ElMessage.success('优惠券已软删除'); await load() } catch(error) { handleError(error); if (error?.response?.status === 409) { ElMessage.warning('优惠券已变化，已刷新列表，请核对后重新删除'); await load() } } }
const grantWarehouses = ref([])
const grantGroups = computed(() => groupWarehouses(grantWarehouses.value))
async function openGrant(row) { resetObject(grantForm, { couponId: row.id, name: row.name, mode: 'INDIVIDUAL', idsText: '', warehouseId: null, enabled: Boolean(row.registrationGrant) }); grantDialog.value = true; try { grantWarehouses.value = (await api.listForwardWarehouses()).data } catch(error) { handleError(error) } }
async function saveGrant() {
  if (saving.value) return
  const data = { mode: grantForm.mode, enabled: grantForm.enabled, warehouseId: grantForm.warehouseId }
  if (data.mode === 'INDIVIDUAL') { const parts = grantForm.idsText.trim().split(/[\s,，]+/); if (!parts.length || parts.some(id => !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)))) return ElMessage.warning('请填写有效客户序号'); data.customerIds = parts.map(Number) }
  if (data.mode === 'WAREHOUSE' && !data.warehouseId) return ElMessage.warning('请选择前置仓')
  saving.value = true
  try { const result = (await api.distributeCoupon(grantForm.couponId, data)).data; grantDialog.value = false; ElMessage.success(data.mode === 'REGISTRATION' ? '注册自动派券设置已保存' : `已发放 ${result.granted} 位客户，跳过 ${result.skipped} 位（已持有或不适用）`); await load() } catch(error) { handleError(error) } finally { saving.value = false }
}

watch(section, () => {
  productGroup.value = null
  categoryQuery.value = ''
  orderDistrict.value = null
  orderDistrictQuery.value = ''
  orderWarehouse.value = null
  orderAudience.value = 'consumer'
  assignDialog.value = false; releaseProofs(); Object.assign(filters, { keyword: '', audience: '', status: '', pageNum: 1, pageSize: 20 }); rows.value = []; total.value = 0; load() }, { immediate: true })
watch(() => [section.value, route.query.orderId], ([current, id]) => { if (current === 'orders' && /^[1-9]\d{0,14}$/.test(String(id || ''))) showOrder({ id: Number(id) }) }, { immediate: true })
onBeforeUnmount(() => { ++loadSequence; releaseProofs() })
</script>

<style scoped>
.proof-grid { display:flex; flex-wrap:wrap; gap:12px; }
.proof-grid .el-image { width:200px; height:160px; background:#f6f7f9; border-radius:6px; }
.proof-group { margin:20px 0; }
.refund-panel { margin-top: 24px; padding-top: 12px; border-top: 1px solid var(--el-border-color); overflow-wrap: anywhere; }.refund-panel p { line-height: 1.6; }.refund-panel .el-alert, .refund-panel .el-collapse { margin: 12px 0; }
.qicai-page { min-height: calc(100vh - 84px); padding: 28px; color: #26331f; background: #f4eee4; }
.page-head { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 24px; }
.live-state { display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:10px;color:#617060; }
.live-state .delayed { color:#ab4c1a; }
.page-head h1 { margin: 6px 0 7px; font-size: 30px; letter-spacing: -1px; }
.page-head p { margin: 0; color: #747568; }
.page-head .eyebrow { color: #8f6c49; font-size: 12px; font-weight: 800; letter-spacing: 2px; }
.revenue { display: flex; flex-wrap: wrap; gap: 10px 20px; align-items: center; margin-bottom: 20px; }
.revenue-heading, .revenue-filters { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
.revenue-heading { margin-right: auto; }
.revenue h2 { margin: 0; font-size: 18px; }
.revenue strong { font-size: 28px; color: #315739; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.revenue small { width: 100%; color: #68685d; line-height: 1.6; }
.revenue-filters { max-width: 100%; }
.revenue-filters :deep(.el-range-editor) { max-width: 100%; width: 270px; flex: 0 1 270px; }
.metrics-grid { display: grid; grid-template-columns: repeat(4, minmax(150px, 1fr)); gap: 14px; margin-bottom: 20px; }
.metric-card, .surface { border: 1px solid #ddd3c5; border-radius: 16px; background: #fffaf2; box-shadow: 0 8px 24px rgba(50, 52, 41, .05); }
.metric-card { min-height: 132px; padding: 20px; }
.metric-card span, .metric-card small { display: block; color: #7d7a70; }
.metric-card strong { display: block; margin: 12px 0 8px; font-size: 28px; }
.surface { padding: 20px; overflow: hidden; }
.surface-title, .toolbar { display: flex; align-items: center; gap: 12px; }
.surface-title { justify-content: space-between; margin-bottom: 12px; }
.surface-title h2 { margin: 0; font-size: 18px; }
.toolbar { margin-bottom: 18px; }
.product-toolbar, .group-return { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
.product-toolbar .el-button + .el-button { margin-left: 0; }
.product-toolbar .el-input { max-width: 100%; }
.group-return { margin-bottom: 18px; }
.group-return strong { font-size: 18px; overflow-wrap: anywhere; }
.category-query { width: min(100%, 250px); }
@media(max-width: 760px) { .product-toolbar .push-right { margin-left: 0; } }
.toolbar .el-input { width: 310px; }
.toolbar .el-select { width: 150px; }
.push-right { margin-left: auto; }
.muted { margin-top: 4px; color: #909184; font-size: 12px; }
h3 { margin-top: 26px; }
@media (max-width: 1100px) { .metrics-grid { grid-template-columns: repeat(2, 1fr); } }
.pickup-number { font-size: 22px; font-weight: 750; letter-spacing: 2px; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.product-rates { padding: 14px 16px; margin: 0 0 18px; background: #f5f7f2; border-radius: 8px; }
.product-rates strong { display: block; margin-bottom: 12px; color: #354c38; }
.product-rates .muted { font-size: 12px; line-height: 1.6; }
</style>
